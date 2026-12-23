import {Download, Plus, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {downloadCsv, getGradeRating} from '../lib/api.ts';
import type {
  BlankAnswerPage,
  ExamGrade,
  ExamSubmission,
  OnlineExam,
  ProctorSessionStatus,
  SchoolDatabase,
} from '../types.ts';
import {Modal} from './Modal.tsx';
import {OnlineExamsView} from './OnlineExamsView.tsx';

interface GradesViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateGrade: (payload: Omit<ExamGrade, 'id' | 'branchId'>) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
  onCreateOnlineExam: (payload: Omit<OnlineExam, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteOnlineExam: (id: string) => Promise<void>;
  onUpsertExamSession: (
    examId: string,
    payload: {
      studentId: string;
      status?: ProctorSessionStatus;
      cameraActive?: boolean;
      consentGiven?: boolean;
      verificationNote?: string;
      eventText?: string;
      incrementWarning?: boolean;
    },
  ) => Promise<void>;
  onSubmitExamAttempt: (
    examId: string,
    payload: {
      studentId: string;
      answers: Record<string, string | number>;
      blankSheetPages?: BlankAnswerPage[];
    },
  ) => Promise<{submission: ExamSubmission; gradeEntry: ExamGrade | null}>;
  onReviewSubmissionGrade: (
    submissionId: string,
    payload: {finalScore: number; remarks: string; reviewerName?: string},
  ) => Promise<void>;
  onUnlockExamSubmission: (
    submissionId: string,
    payload: {reason: string; actorName?: string},
  ) => Promise<void>;
}

export function GradesView({
  data,
  selectedBranchId,
  onCreateGrade,
  onDeleteGrade,
  onCreateOnlineExam,
  onDeleteOnlineExam,
  onUpsertExamSession,
  onSubmitExamAttempt,
  onReviewSubmissionGrade,
  onUnlockExamSubmission,
}: GradesViewProps) {
  const [activeTab, setActiveTab] = useState<'gradebook' | 'online_exams'>('online_exams');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [studentId, setStudentId] = useState(data.students[0]?.id ?? '');
  const [courseId, setCourseId] = useState(data.courses[0]?.id ?? '');
  const [examTitle, setExamTitle] = useState('اختبار منتصف الفصل');
  const [score, setScore] = useState('90');
  const [maxScore, setMaxScore] = useState('100');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const courseById = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c])),
    [data.courses],
  );

  const pendingReviewCount = useMemo(
    () => (data.examSubmissions ?? []).filter((s) => s.manualGradingPending).length,
    [data.examSubmissions],
  );

  const filteredGrades = useMemo(() => {
    return data.grades.filter((g) => {
      if (selectedBranchId !== 'all' && g.branchId !== selectedBranchId) return false;
      if (courseFilter !== 'all' && g.courseId !== courseFilter) return false;
      return true;
    });
  }, [data.grades, selectedBranchId, courseFilter]);

  const averagePct = useMemo(() => {
    if (filteredGrades.length === 0) return 0;
    const sum = filteredGrades.reduce(
      (acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0),
      0,
    );
    return Math.round(sum / filteredGrades.length);
  }, [filteredGrades]);

  const passRatePct = useMemo(() => {
    if (filteredGrades.length === 0) return 100;
    const passed = filteredGrades.filter(
      (g) => g.maxScore > 0 && g.score / g.maxScore >= 0.6,
    ).length;
    return Math.round((passed / filteredGrades.length) * 100);
  }, [filteredGrades]);

  function handleExportCsv() {
    downloadCsv(
      'academic-grades.csv',
      ['الطالب', 'المقرر', 'الاختبار', 'الدرجة', 'الدرجة العظمى', 'التقدير', 'التاريخ'],
      filteredGrades.map((g) => [
        studentById.get(g.studentId)?.fullName ?? '',
        courseById.get(g.courseId)?.title ?? '',
        g.examTitle,
        g.score,
        g.maxScore,
        getGradeRating(g.score, g.maxScore).label,
        g.examDate,
      ]),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateGrade({
        studentId,
        courseId,
        examTitle,
        score: Number(score) || 0,
        maxScore: Number(maxScore) || 100,
        examDate,
        remarks,
      });
      setModalOpen(false);
      setRemarks('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ الدرجة.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            منصة الامتحانات الإلكترونية، المراقبة، وسجل الدرجات
          </h2>
          <p className="text-xs text-slate-500">
            منشئ الامتحانات والأسئلة الذكي، ورقة الإجابة البيضاء، لوحة المراقب الحية، واعتماد النتائج
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('online_exams')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'online_exams'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>الامتحانات والمراقبة ({data.onlineExams.length})</span>
              {pendingReviewCount > 0 && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono-nums text-[10px] font-bold ${
                    activeTab === 'online_exams'
                      ? 'bg-amber-400 text-slate-900'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pendingReviewCount} بانتظار التصحيح
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gradebook')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'gradebook'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              سجل الدرجات الرسمي ({filteredGrades.length})
            </button>
          </div>

          {activeTab === 'gradebook' && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تصدير النتائج</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudentId(data.students[0]?.id ?? '');
                  setCourseId(data.courses[0]?.id ?? '');
                  setFormError('');
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>رصد درجة جديدة</span>
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === 'online_exams' ? (
        <OnlineExamsView
          data={data}
          selectedBranchId={selectedBranchId}
          onCreateOnlineExam={onCreateOnlineExam}
          onDeleteOnlineExam={onDeleteOnlineExam}
          onUpsertExamSession={onUpsertExamSession}
          onSubmitExamAttempt={onSubmitExamAttempt}
          onReviewSubmissionGrade={onReviewSubmissionGrade}
          onUnlockExamSubmission={onUnlockExamSubmission}
        />
      ) : (
        <>
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-600">تصفية بالمقرر:</label>
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-800 focus:outline-none"
              >
                <option value="all">جميع المقررات</option>
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs">
              <span>
                عدد التقييمات:{' '}
                <strong className="font-mono-nums text-slate-900">{filteredGrades.length}</strong>
              </span>
              <span>
                نسبة النجاح:{' '}
                <strong className="font-mono-nums text-teal-700">{passRatePct}%</strong>
              </span>
              <span>
                المتوسط العام:{' '}
                <strong className="font-mono-nums text-blue-900">{averagePct}%</strong>
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            {filteredGrades.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-900">لا توجد درجات مرصودة</p>
                <p className="mt-1 text-xs text-slate-500">ابدأ برصد أول تقييم أو اختبار للطلاب.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="px-5 py-3">الطالب</th>
                      <th className="px-4 py-3">المقرر</th>
                      <th className="px-4 py-3">الاختبار والتاريخ</th>
                      <th className="px-4 py-3">الدرجة</th>
                      <th className="px-4 py-3">التقدير</th>
                      <th className="px-4 py-3">ملاحظات المعلم</th>
                      <th className="px-5 py-3 text-end">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredGrades.map((entry) => {
                      const student = studentById.get(entry.studentId);
                      const course = courseById.get(entry.courseId);
                      const rating = getGradeRating(entry.score, entry.maxScore);
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">{student?.fullName ?? '—'}</p>
                            <p className="font-mono-nums text-[11px] text-slate-500">
                              {student?.studentCode ?? ''}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-medium text-slate-800">{course?.title ?? '—'}</p>
                            <p className="font-mono-nums text-[11px] text-slate-500">{course?.code}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs text-slate-800">{entry.examTitle}</p>
                            <p className="font-mono-nums text-[11px] text-slate-500">{entry.examDate}</p>
                          </td>
                          <td className="px-4 py-3 font-mono-nums text-xs font-bold text-slate-900">
                            {entry.score} / {entry.maxScore}
                          </td>
                          <td className={`px-4 py-3 text-xs font-semibold ${rating.tone}`}>
                            {rating.label}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{entry.remarks || '—'}</td>
                          <td className="px-5 py-3 text-end">
                            <button
                              type="button"
                              onClick={() => void onDeleteGrade(entry.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                              title="حذف الدرجة"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal open={modalOpen} title="رصد درجة اختبار / تقييم" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الطالب</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المقرر</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان الاختبار</label>
            <input
              type="text"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الدرجة المستحقة</label>
              <input
                type="number"
                required
                min={0}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الدرجة العظمى</label>
              <input
                type="number"
                required
                min={10}
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">التاريخ</label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">ملاحظات</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="ملاحظة اختيارية حول أداء الطالب"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'جاري الحفظ...' : 'حفظ الدرجة'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

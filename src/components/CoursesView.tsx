import {BookOpen, FileText, HelpCircle, Pencil, Plus, Trash2, Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import {MATERIAL_TYPE_LABEL} from '../lib/api.ts';
import type {
  Course,
  CurriculumLesson,
  CurriculumMaterialType,
  CurriculumQaItem,
  SchoolDatabase,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface CoursesViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateCourse: (payload: Omit<Course, 'id' | 'enrolledCount'>) => Promise<void>;
  onUpdateCourse: (id: string, payload: Partial<Course>) => Promise<void>;
  onDeleteCourse: (id: string) => Promise<void>;
  onCreateCurriculumLesson?: (payload: Omit<CurriculumLesson, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateCurriculumLesson?: (id: string, payload: Partial<CurriculumLesson>) => Promise<void>;
  onDeleteCurriculumLesson?: (id: string) => Promise<void>;
}

export function CoursesView({
  data,
  selectedBranchId,
  onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onCreateCurriculumLesson,
  onUpdateCurriculumLesson,
  onDeleteCurriculumLesson,
}: CoursesViewProps) {
  const [activeTab, setActiveTab] = useState<'courses' | 'materials'>('courses');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [enrollCourse, setEnrollCourse] = useState<Course | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [teacherId, setTeacherId] = useState(data.teachers[0]?.id ?? '');
  const [grade, setGrade] = useState('الأول الثانوي');
  const [schedule, setSchedule] = useState('الأحد - الثلاثاء · 09:00 ص');
  const [room, setRoom] = useState('قاعة A-101');
  const [capacity, setCapacity] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Curriculum / Malazem / Explanations / Q&A state
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<CurriculumLesson | null>(null);
  const [matBranchId, setMatBranchId] = useState(data.branches[0]?.id ?? '');
  const [matCourseId, setMatCourseId] = useState(data.courses[0]?.id ?? '');
  const [matType, setMatType] = useState<CurriculumMaterialType>('malzama');
  const [matTitle, setMatTitle] = useState('');
  const [matGrade, setMatGrade] = useState('الأول الثانوي');
  const [matApprovedBy, setMatApprovedBy] = useState('');
  const [matContent, setMatContent] = useState('');
  const [matAttachmentUrl, setMatAttachmentUrl] = useState('');
  const [matQaItems, setMatQaItems] = useState<CurriculumQaItem[]>([]);
  const [matSubmitting, setMatSubmitting] = useState(false);
  const [matError, setMatError] = useState('');

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );
  const teacherNameById = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t.fullName])),
    [data.teachers],
  );

  const courses = useMemo(() => {
    if (selectedBranchId === 'all') return data.courses;
    return data.courses.filter((c) => c.branchId === selectedBranchId);
  }, [data.courses, selectedBranchId]);

  const curriculumMaterials = useMemo(() => {
    const list = data.curriculumLessons ?? [];
    if (selectedBranchId === 'all') return list;
    return list.filter((l) => l.branchId === selectedBranchId);
  }, [data.curriculumLessons, selectedBranchId]);

  function openCreateMaterial() {
    setEditingMaterial(null);
    setMatBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
    setMatCourseId(courses[0]?.id ?? data.courses[0]?.id ?? '');
    setMatType('malzama');
    setMatTitle('');
    setMatGrade('الأول الثانوي');
    setMatApprovedBy(data.teachers[0]?.fullName ?? 'المعلم المعتمد');
    setMatContent('');
    setMatAttachmentUrl('');
    setMatQaItems([]);
    setMatError('');
    setMatModalOpen(true);
  }

  function openEditMaterial(item: CurriculumLesson) {
    setEditingMaterial(item);
    setMatBranchId(item.branchId);
    setMatCourseId(item.courseId);
    setMatType(item.materialType ?? 'lesson');
    setMatTitle(item.title);
    setMatGrade(item.grade);
    setMatApprovedBy(item.approvedBy);
    setMatContent(item.content);
    setMatAttachmentUrl(item.attachmentUrl ?? '');
    setMatQaItems(item.qaItems ?? []);
    setMatError('');
    setMatModalOpen(true);
  }

  async function handleSaveMaterial(e: React.FormEvent) {
    e.preventDefault();
    setMatError('');
    setMatSubmitting(true);
    const cleanedQa = matQaItems.filter((q) => q.question.trim() && q.answer.trim());
    try {
      if (editingMaterial && onUpdateCurriculumLesson) {
        await onUpdateCurriculumLesson(editingMaterial.id, {
          branchId: matBranchId,
          courseId: matCourseId,
          materialType: matType,
          title: matTitle.trim(),
          grade: matGrade.trim(),
          approvedBy: matApprovedBy.trim() || 'المعلم المعتمد',
          content: matContent.trim(),
          attachmentUrl: matAttachmentUrl.trim() || undefined,
          qaItems: cleanedQa,
        });
      } else if (onCreateCurriculumLesson) {
        await onCreateCurriculumLesson({
          branchId: matBranchId,
          courseId: matCourseId,
          materialType: matType,
          title: matTitle.trim(),
          grade: matGrade.trim(),
          approvedBy: matApprovedBy.trim() || 'المعلم المعتمد',
          content: matContent.trim(),
          attachmentUrl: matAttachmentUrl.trim() || undefined,
          qaItems: cleanedQa.length > 0 ? cleanedQa : undefined,
        });
      }
      setMatModalOpen(false);
    } catch (err) {
      setMatError(err instanceof Error ? err.message : 'تعذر حفظ الدرس أو الملزمة.');
    } finally {
      setMatSubmitting(false);
    }
  }

  function openCreate() {
    setEditingCourse(null);
    setTitle('');
    setCode('');
    setBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
    setTeacherId(data.teachers[0]?.id ?? '');
    setGrade('الأول الثانوي');
    setSchedule('الأحد - الثلاثاء · 09:00 ص');
    setRoom('قاعة A-101');
    setCapacity('25');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(course: Course) {
    setEditingCourse(course);
    setTitle(course.title);
    setCode(course.code);
    setBranchId(course.branchId);
    setTeacherId(course.teacherId);
    setGrade(course.grade);
    setSchedule(course.schedule);
    setRoom(course.room);
    setCapacity(String(course.capacity));
    setFormError('');
    setModalOpen(true);
  }

  function openEnrollModal(course: Course) {
    setEnrollCourse(course);
    setSelectedStudentIds(course.studentIds ?? []);
  }

  function toggleStudent(studentId: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    );
  }

  async function handleSaveEnrollment() {
    if (!enrollCourse) return;
    setSubmitting(true);
    try {
      await onUpdateCourse(enrollCourse.id, {studentIds: selectedStudentIds});
      setEnrollCourse(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingCourse) {
        await onUpdateCourse(editingCourse.id, {
          title,
          code,
          branchId,
          teacherId,
          grade,
          schedule,
          room,
          capacity: Number(capacity) || 25,
        });
      } else {
        await onCreateCourse({
          title,
          code,
          branchId,
          teacherId,
          grade,
          schedule,
          room,
          capacity: Number(capacity) || 25,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ المقرر الدراسي.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">المناهج والحصص الدراسية</h2>
          <p className="text-xs text-slate-500">
            تنظيم الشعب، القاعات، الجداول الأسبوعية، وتسجيل الطلاب في المقررات
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onCreateCurriculumLesson && (
            <button
              type="button"
              onClick={openCreateMaterial}
              className="inline-flex items-center gap-2 rounded-md border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 whitespace-nowrap shrink-0"
            >
              <FileText className="h-4 w-4" />
              <span>إضافة درس / ملزمة / شرح</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة مقرر / فصل</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('courses')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold ${
            activeTab === 'courses'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>المقررات والفصول ({courses.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('materials')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold ${
            activeTab === 'materials'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>الملازم، الشروحات، والأسئلة والأجوبة ({curriculumMaterials.length})</span>
        </button>
      </div>

      {activeTab === 'materials' ? (
        <div className="space-y-4">
          {curriculumMaterials.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center text-xs text-slate-500">
              لا توجد ملازم أو شروحات مضافة بعد. اضغط على «إضافة درس / ملزمة / شرح» للنشر الفوري للطلاب.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {curriculumMaterials.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                        {MATERIAL_TYPE_LABEL[item.materialType ?? 'lesson']}
                      </span>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-[11px] text-slate-500">
                        {branchNameById.get(item.branchId) ?? 'الفرع'} · {item.grade} · إعداد:{' '}
                        {item.approvedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onUpdateCurriculumLesson && (
                        <button
                          type="button"
                          onClick={() => openEditMaterial(item)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="تعديل"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {onDeleteCurriculumLesson && (
                        <button
                          type="button"
                          onClick={() => void onDeleteCurriculumLesson(item.id)}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="whitespace-pre-line text-slate-700 leading-relaxed line-clamp-4">
                    {item.content}
                  </p>
                  {item.qaItems && item.qaItems.length > 0 && (
                    <p className="inline-flex items-center gap-1 font-semibold text-teal-700">
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>يتضمن {item.qaItems.length} سؤال وجواب منشور للطلاب</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {courses.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا توجد مقررات مسجلة لهذا الفرع</p>
            <p className="mt-1 text-xs text-slate-500">أضف مقررًا أو شعبة دراسية جديدة للبدء.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">الرمز</th>
                  <th className="px-4 py-3">المقرر الدراسي</th>
                  <th className="px-4 py-3">المعلم المسؤول</th>
                  <th className="px-4 py-3">الجدول والقاعة</th>
                  <th className="px-4 py-3">الفرع</th>
                  <th className="px-4 py-3">المسجلون / السعة</th>
                  <th className="px-5 py-3 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono-nums text-xs font-semibold text-blue-900">
                      {course.code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{course.title}</p>
                      <p className="text-[11px] text-slate-500">{course.grade}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-800">
                      {teacherNameById.get(course.teacherId) ?? 'غير معين'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-800">{course.schedule}</p>
                      <p className="text-[11px] text-slate-500">{course.room}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {branchNameById.get(course.branchId) ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono-nums text-xs font-semibold text-slate-900">
                      {course.enrolledCount} / {course.capacity}
                    </td>
                    <td className="px-5 py-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEnrollModal(course)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                          title="تسكين الطلاب في المقرر"
                        >
                          <Users className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(course)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="تعديل المقرر"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteCourse(course.id)}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="حذف المقرر"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Create / Edit Course Modal */}
      <Modal
        open={modalOpen}
        title={editingCourse ? 'تعديل بيانات المقرر الدراسي' : 'إضافة مقرر وفصل دراسي'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">اسم المقرر</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مختبر الفيزياء الحديثة"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الرمز</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PHYS-201"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الفرع</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المعلم</label>
              <select
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الصف المستهدف</label>
              <input
                type="text"
                required
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">السعة القصوى</label>
              <input
                type="number"
                required
                min={5}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الجدول</label>
              <input
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">القاعة</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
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
              {submitting ? 'جاري الحفظ...' : editingCourse ? 'حفظ التعديلات' : 'إضافة المقرر'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Students Modal */}
      <Modal
        open={Boolean(enrollCourse)}
        title={enrollCourse ? `تسكين الطلاب — ${enrollCourse.title}` : ''}
        onClose={() => setEnrollCourse(null)}
      >
        {enrollCourse && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              اختر الطلاب المسجلين في هذا المقرر ({selectedStudentIds.length} محدد):
            </p>
            <div className="max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-md border border-slate-200">
              {data.students.map((student) => {
                const checked = selectedStudentIds.includes(student.id);
                return (
                  <label
                    key={student.id}
                    className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-xs hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{student.fullName}</p>
                      <p className="text-slate-500">
                        <span className="font-mono-nums">{student.studentCode}</span> · {student.grade}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStudent(student.id)}
                      className="h-4 w-4 accent-blue-900"
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setEnrollCourse(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSaveEnrollment()}
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'جاري الحفظ...' : 'حفظ التسكين'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Curriculum Lesson / Malzama / Q&A Modal */}
      <Modal
        open={matModalOpen}
        title={editingMaterial ? 'تعديل درس / ملزمة / شرح' : 'إضافة درس أو ملزمة أو سؤال وجواب'}
        onClose={() => setMatModalOpen(false)}
      >
        <form onSubmit={handleSaveMaterial} className="space-y-4 text-xs">
          {matError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {matError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">النوع</label>
              <select
                value={matType}
                onChange={(e) => setMatType(e.target.value as CurriculumMaterialType)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(Object.keys(MATERIAL_TYPE_LABEL) as CurriculumMaterialType[]).map((k) => (
                  <option key={k} value={k}>
                    {MATERIAL_TYPE_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المدرسة / الفرع</label>
              <select
                value={matBranchId}
                onChange={(e) => setMatBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المقرر المرتبط</label>
              <select
                value={matCourseId}
                onChange={(e) => setMatCourseId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الصف الدراسي</label>
              <input
                type="text"
                required
                value={matGrade}
                onChange={(e) => setMatGrade(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">العنوان *</label>
            <input
              type="text"
              required
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              placeholder="مثال: ملزمة الفصل الأول — الفيزياء"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">إعداد / اعتماد</label>
              <input
                type="text"
                value={matApprovedBy}
                onChange={(e) => setMatApprovedBy(e.target.value)}
                placeholder="أ. اسم المدرس"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">رابط مرفق PDF (اختياري)</label>
              <input
                type="url"
                dir="ltr"
                value={matAttachmentUrl}
                onChange={(e) => setMatAttachmentUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">محتوى الشرح أو الملزمة *</label>
            <textarea
              rows={4}
              required
              value={matContent}
              onChange={(e) => setMatContent(e.target.value)}
              placeholder="اكتب الشرح التفصيلي أو خلاصة الملزمة هنا ليظهر فوراً في بوابة الطلاب..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">الأسئلة والأجوبة المرفقة (اختياري)</span>
              <button
                type="button"
                onClick={() =>
                  setMatQaItems((prev) => [
                    ...prev,
                    {id: `qa-${Date.now()}`, question: '', answer: ''},
                  ])
                }
                className="rounded border border-blue-200 bg-white px-2.5 py-1 font-bold text-blue-800 hover:bg-blue-50"
              >
                + إضافة سؤال وجواب
              </button>
            </div>
            {matQaItems.map((qa, idx) => (
              <div key={qa.id} className="space-y-1.5 rounded border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-600">سؤال #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMatQaItems((prev) => prev.filter((item) => item.id !== qa.id))
                    }
                    className="text-rose-600 hover:underline"
                  >
                    حذف
                  </button>
                </div>
                <input
                  type="text"
                  value={qa.question}
                  onChange={(e) =>
                    setMatQaItems((prev) =>
                      prev.map((item) =>
                        item.id === qa.id ? {...item, question: e.target.value} : item,
                      ),
                    )
                  }
                  placeholder="نص السؤال..."
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <textarea
                  rows={2}
                  value={qa.answer}
                  onChange={(e) =>
                    setMatQaItems((prev) =>
                      prev.map((item) =>
                        item.id === qa.id ? {...item, answer: e.target.value} : item,
                      ),
                    )
                  }
                  placeholder="الإجابة النموذجية..."
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setMatModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={matSubmitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {matSubmitting ? 'جاري الحفظ...' : editingMaterial ? 'حفظ التعديلات' : 'نشر وحفظ'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

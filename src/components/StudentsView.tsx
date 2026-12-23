import {CheckCircle2, Download, Eye, Pencil, Plus, Search, Trash2, UserCheck, X, XCircle} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  downloadCsv,
  formatCurrency,
  getGradeRating,
  INVOICE_STATUS_LABEL,
  STUDENT_STATUS_LABEL,
} from '../lib/api.ts';
import type {SchoolDatabase, Student, StudentStatus} from '../types.ts';
import {Modal} from './Modal.tsx';

interface StudentsViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateStudent: (payload: Omit<Student, 'id' | 'studentCode' | 'enrolledAt'>) => Promise<void>;
  onUpdateStudent: (id: string, payload: Partial<Student>) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onApproveAdmission?: (id: string) => Promise<void>;
  onRejectAdmission?: (id: string) => Promise<void>;
  onDeleteAdmission?: (id: string) => Promise<void>;
}

export function StudentsView({
  data,
  selectedBranchId,
  onCreateStudent,
  onUpdateStudent,
  onDeleteStudent,
  onApproveAdmission,
  onRejectAdmission,
  onDeleteAdmission,
}: StudentsViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [activeTab, setActiveTab] = useState<'students' | 'admissions'>('students');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);

  const [fullName, setFullName] = useState('');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [grade, setGrade] = useState('الأول الثانوي');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [status, setStatus] = useState<StudentStatus>('active');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(50);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );
  const courseById = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c])),
    [data.courses],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.students.filter((student) => {
      if (selectedBranchId !== 'all' && student.branchId !== selectedBranchId) return false;
      if (statusFilter !== 'all' && student.status !== statusFilter) return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.studentCode.toLowerCase().includes(q) ||
        student.guardianName.toLowerCase().includes(q) ||
        student.grade.toLowerCase().includes(q)
      );
    });
  }, [data.students, search, selectedBranchId, statusFilter]);

  const admissions = useMemo(() => {
    const list = data.studentAdmissions ?? [];
    if (selectedBranchId === 'all') return list;
    return list.filter((a) => a.branchId === selectedBranchId);
  }, [data.studentAdmissions, selectedBranchId]);

  const pendingAdmissionsCount = admissions.filter((a) => a.status === 'pending').length;

  function openCreateModal() {
    setEditingStudent(null);
    setFullName('');
    setBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
    setGrade('الأول الثانوي');
    setGuardianName('');
    setGuardianPhone('');
    setStatus('active');
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(student: Student) {
    setEditingStudent(student);
    setFullName(student.fullName);
    setBranchId(student.branchId);
    setGrade(student.grade);
    setGuardianName(student.guardianName);
    setGuardianPhone(student.guardianPhone);
    setStatus(student.status);
    setFormError('');
    setModalOpen(true);
  }

  function handleExportCsv() {
    downloadCsv(
      'students-registry.csv',
      ['الرقم الأكاديمي', 'الاسم', 'الصف', 'الفرع', 'ولي الأمر', 'الجوال', 'الحالة', 'تاريخ التسجيل'],
      filteredStudents.map((s) => [
        s.studentCode,
        s.fullName,
        s.grade,
        branchNameById.get(s.branchId) ?? '',
        s.guardianName,
        s.guardianPhone,
        STUDENT_STATUS_LABEL[s.status],
        s.enrolledAt,
      ]),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingStudent) {
        await onUpdateStudent(editingStudent.id, {
          fullName,
          branchId,
          grade,
          guardianName,
          guardianPhone,
          status,
        });
      } else {
        await onCreateStudent({
          fullName,
          branchId,
          grade,
          guardianName,
          guardianPhone,
          status,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ بيانات الطالب.');
    } finally {
      setSubmitting(false);
    }
  }

  const profileGrades = profileStudent
    ? data.grades.filter((g) => g.studentId === profileStudent.id)
    : [];
  const profileInvoices = profileStudent
    ? data.invoices.filter((i) => i.studentId === profileStudent.id)
    : [];
  const profileAttendance = profileStudent
    ? data.attendance.filter((a) => a.studentId === profileStudent.id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">سجل الطلاب والتسجيل</h2>
          <p className="text-xs text-slate-500">
            إدارة ملفات الطلاب، بيانات أولياء الأمور، والسجل الأكاديمي والمالي
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>تسجيل طالب جديد</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`rounded-md px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'students'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          سجل الطلاب المعتمدين ({filteredStudents.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('admissions')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold transition-colors ${
            activeTab === 'admissions'
              ? 'bg-blue-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>طلبات التقديم من بوابة الزبائن ({admissions.length})</span>
          {pendingAdmissionsCount > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 font-mono-nums text-[10px] font-bold text-slate-900">
              {pendingAdmissionsCount}
            </span>
          )}
        </button>
      </div>

      {/* Deletion Protection Feedback */}
      {deleteError && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            className="text-amber-700 hover:underline"
          >
            إغلاق
          </button>
        </div>
      )}

      {activeTab === 'admissions' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {admissions.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-slate-500">
              لا توجد طلبات تقديم واردة من بوابة الزبائن حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-4 py-3">رقم الوصل</th>
                    <th className="px-4 py-3">اسم الطالب</th>
                    <th className="px-4 py-3">الصف والمدرسة</th>
                    <th className="px-4 py-3">ولي الأمر</th>
                    <th className="px-4 py-3">الحالة</th>
                    <th className="px-4 py-3 text-end">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {admissions.map((adm) => (
                    <tr key={adm.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono-nums font-bold text-blue-800">
                        {adm.receiptNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{adm.fullName}</p>
                        <p className="font-mono-nums text-[11px] text-slate-500">{adm.submittedAt}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{adm.grade}</p>
                        <p className="text-[11px] text-slate-500">
                          {branchNameById.get(adm.branchId) ?? 'المدرسة'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{adm.guardianName}</p>
                        <p className="font-mono-nums text-[11px] text-slate-500">{adm.guardianPhone}</p>
                      </td>
                      <td className="px-4 py-3 font-bold">
                        <span
                          className={
                            adm.status === 'approved'
                              ? 'text-teal-700'
                              : adm.status === 'rejected'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                          }
                        >
                          {adm.status === 'approved'
                            ? 'معتمد ومسجل'
                            : adm.status === 'rejected'
                              ? 'مرفوض'
                              : 'قيد المراجعة'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {adm.status === 'pending' && onApproveAdmission && (
                            <button
                              type="button"
                              onClick={async () => {
                                setDeleteError('');
                                try {
                                  await onApproveAdmission(adm.id);
                                } catch (err) {
                                  setDeleteError(
                                    err instanceof Error ? err.message : 'تعذر اعتماد الطلب.',
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2.5 py-1 font-bold text-teal-800 hover:bg-teal-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>اعتماد لطالب رسمي</span>
                            </button>
                          )}
                          {adm.status === 'pending' && onRejectAdmission && (
                            <button
                              type="button"
                              onClick={() => void onRejectAdmission(adm.id)}
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800 hover:bg-amber-100"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>رفض</span>
                            </button>
                          )}
                          {onDeleteAdmission && (
                            <button
                              type="button"
                              onClick={() => void onDeleteAdmission(adm.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                              title="حذف الطلب"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>

      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، الرقم الأكاديمي، أو ولي الأمر..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 ps-9 pe-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
          {(
            [
              ['all', 'الكل'],
              ['active', 'منتظم'],
              ['suspended', 'موقوف'],
              ['graduated', 'متخرج'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filteredStudents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا توجد نتائج مطابقة لبحثك</p>
            <p className="mt-1 text-xs text-slate-500">
              يمكنك تعديل معايير البحث أو إضافة طالب جديد إلى السجل.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل طالب جديد</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">الرقم الأكاديمي</th>
                  <th className="px-4 py-3">اسم الطالب</th>
                  <th className="px-4 py-3">الصف الدراسي</th>
                  <th className="px-4 py-3">الفرع</th>
                  <th className="px-4 py-3">ولي الأمر</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-5 py-3 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredStudents.slice(0, visibleLimit).map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono-nums text-xs font-semibold text-slate-600">
                      {student.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setProfileStudent(student)}
                        className="text-start font-semibold text-slate-900 hover:text-blue-900 hover:underline"
                      >
                        {student.fullName}
                      </button>
                      <p className="font-mono-nums text-[11px] text-slate-500">
                        تاريخ التسجيل: {student.enrolledAt}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{student.grade}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {branchNameById.get(student.branchId) ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-slate-800">{student.guardianName}</p>
                      <p className="font-mono-nums text-[11px] text-slate-500">
                        {student.guardianPhone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span
                        className={
                          student.status === 'active'
                            ? 'text-emerald-700'
                            : student.status === 'suspended'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }
                      >
                        {STUDENT_STATUS_LABEL[student.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setProfileStudent(student)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                          title="عرض الملف الشامل"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="تعديل بيانات الطالب"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setDeleteError('');
                            try {
                              await onDeleteStudent(student.id);
                            } catch (err) {
                              setDeleteError(
                                err instanceof Error ? err.message : 'تعذر حذف سجل الطالب.',
                              );
                            }
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                          title="حذف الطالب"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredStudents.length > visibleLimit && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
                <span>
                  عرض {visibleLimit} من أصل {filteredStudents.length} طالب
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((v) => v + 100)}
                    className="rounded border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    عرض 100 إضافي
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredStudents.length)}
                    className="rounded border border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    عرض الكل
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
        </>
      )}

      {/* Student Profile Drawer */}
      {profileStudent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{profileStudent.fullName}</h3>
                <p className="font-mono-nums text-xs text-slate-500">
                  {profileStudent.studentCode} · {profileStudent.grade}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileStudent(null)}
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="إغلاق الملف"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-4 border-b border-slate-200 pb-5 text-xs">
                <div>
                  <p className="text-slate-500">الفرع</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {branchNameById.get(profileStudent.branchId) ?? '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">ولي الأمر</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {profileStudent.guardianName} ·{' '}
                    <span className="font-mono-nums">{profileStudent.guardianPhone}</span>
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">الحالة الدراسية</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {STUDENT_STATUS_LABEL[profileStudent.status]}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">سجلات الحضور</p>
                  <p className="mt-0.5 font-mono-nums font-semibold text-slate-900">
                    {profileAttendance.filter((a) => a.status === 'present').length} حاضر /{' '}
                    {profileAttendance.length} إجمالي
                  </p>
                </div>
              </div>

              <div>
                <h4 className="mb-3 text-sm font-bold text-slate-900">النتائج والدرجات الأكاديمية</h4>
                {profileGrades.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد درجات مرصودة لهذا الطالب حتى الآن.</p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {profileGrades.map((g) => {
                      const rating = getGradeRating(g.score, g.maxScore);
                      return (
                        <div key={g.id} className="flex items-center justify-between px-4 py-3 text-xs">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {courseById.get(g.courseId)?.title ?? 'مقرر دراسي'}
                            </p>
                            <p className="text-slate-500">{g.examTitle}</p>
                          </div>
                          <div className="text-end">
                            <p className="font-mono-nums font-bold text-slate-900">
                              {g.score} / {g.maxScore}
                            </p>
                            <p className={`font-semibold ${rating.tone}`}>{rating.label}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <h4 className="mb-3 text-sm font-bold text-slate-900">الفواتير والرسوم الدراسية</h4>
                {profileInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد فواتير مصدرة لهذا الطالب.</p>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {profileInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between px-4 py-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{inv.title}</p>
                          <p className="font-mono-nums text-slate-500">
                            {inv.invoiceNumber} · استحقاق {inv.dueDate}
                          </p>
                        </div>
                        <div className="text-end">
                          <p className="font-mono-nums font-bold text-slate-900">
                            {formatCurrency(inv.amount, currency)}
                          </p>
                          <p
                            className={`font-semibold ${
                              inv.status === 'paid'
                                ? 'text-emerald-700'
                                : inv.status === 'overdue'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {INVOICE_STATUS_LABEL[inv.status]}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingStudent ? 'تعديل بيانات الطالب' : 'تسجيل طالب جديد'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم الطالب الكامل</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="الاسم الثلاثي"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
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
              <label className="mb-1 block text-xs font-semibold text-slate-700">الصف الدراسي</label>
              <input
                type="text"
                required
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">اسم ولي الأمر</label>
              <input
                type="text"
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">جوال ولي الأمر</label>
              <input
                type="text"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="0500000000"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">الحالة الدراسية</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StudentStatus)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            >
              <option value="active">منتظم</option>
              <option value="suspended">موقوف مؤقتاً</option>
              <option value="graduated">متخرج</option>
            </select>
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
              {submitting ? 'جاري الحفظ...' : editingStudent ? 'حفظ التعديلات' : 'تأكيد التسجيل'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

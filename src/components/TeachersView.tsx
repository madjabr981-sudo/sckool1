import {CheckCircle2, Clock, FileSpreadsheet, Pencil, Plus, Printer, Search, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  formatCurrency,
  PAY_MODEL_LABEL,
  STAFF_CATEGORY_LABEL,
  TEACHER_STATUS_LABEL,
} from '../lib/api.ts';
import type {
  SchoolDatabase,
  StaffCategory,
  StaffPayModel,
  Teacher,
  TeacherStatus,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface TeachersViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateTeacher: (payload: Omit<Teacher, 'id' | 'employeeCode'>) => Promise<void>;
  onUpdateTeacher: (id: string, payload: Partial<Teacher>) => Promise<void>;
  onLogStaffSession: (
    id: string,
    payload: {
      sessionKey: string;
      kind: 'completed' | 'cancelled' | 'makeup' | 'late' | 'exam_proctoring';
      note?: string;
    },
  ) => Promise<void>;
  onApproveStaffPayroll: (id: string) => Promise<void>;
  onDeleteTeacher: (id: string) => Promise<void>;
}

const SESSION_KIND_LABELS = [
  {value: 'completed', label: 'حصة منفذة'},
  {value: 'makeup', label: 'حصة تعويضية'},
  {value: 'exam_proctoring', label: 'مراقبة امتحان'},
  {value: 'cancelled', label: 'حصة ملغاة'},
  {value: 'late', label: 'تسجيل تأخر'},
] as const;

export function TeachersView({
  data,
  selectedBranchId,
  onCreateTeacher,
  onUpdateTeacher,
  onLogStaffSession,
  onApproveStaffPayroll,
  onDeleteTeacher,
}: TeachersViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StaffCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);

  const [fullName, setFullName] = useState('');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [department, setDepartment] = useState('الرياضيات والعلوم');
  const [subject, setSubject] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('8500');
  const [status, setStatus] = useState<TeacherStatus>('active');
  const [staffCategory, setStaffCategory] = useState<StaffCategory>('permanent_teacher');
  const [payModel, setPayModel] = useState<StaffPayModel>('monthly_salary');
  const [rateAmount, setRateAmount] = useState('0');
  const [weeklyLessonsQuota, setWeeklyLessonsQuota] = useState('18');
  const [assignedGrades, setAssignedGrades] = useState('الصف العاشر - أ');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Session Logging Modal State
  const [sessionTeacher, setSessionTeacher] = useState<Teacher | null>(null);
  const [sessionKey, setSessionKey] = useState('');
  const [sessionKind, setSessionKind] = useState<
    'completed' | 'cancelled' | 'makeup' | 'late' | 'exam_proctoring'
  >('completed');
  const [sessionNote, setSessionNote] = useState('');
  const [sessionError, setSessionError] = useState('');
  const [sessionSuccess, setSessionSuccess] = useState('');
  const [sessionSubmitting, setSessionSubmitting] = useState(false);

  // Payroll Dues Statement Modal
  const [payrollStatementOpen, setPayrollStatementOpen] = useState(false);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.teachers.filter((teacher) => {
      if (selectedBranchId !== 'all' && teacher.branchId !== selectedBranchId) return false;
      if (categoryFilter !== 'all' && (teacher.staffCategory ?? 'permanent_teacher') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        teacher.fullName.toLowerCase().includes(q) ||
        teacher.department.toLowerCase().includes(q) ||
        teacher.subject.toLowerCase().includes(q) ||
        teacher.employeeCode.toLowerCase().includes(q)
      );
    });
  }, [data.teachers, search, selectedBranchId, categoryFilter]);

  const totalPayroll = useMemo(
    () => filteredTeachers.reduce((sum, t) => sum + t.monthlySalary, 0),
    [filteredTeachers],
  );
  const pendingApprovalCount = useMemo(
    () => filteredTeachers.filter((t) => !t.payrollApproved).length,
    [filteredTeachers],
  );

  function openCreateModal() {
    setEditingTeacher(null);
    setFullName('');
    setBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
    setDepartment('الرياضيات والعلوم');
    setSubject('');
    setPhone('');
    setMonthlySalary('8500');
    setStatus('active');
    setStaffCategory('permanent_teacher');
    setPayModel('monthly_salary');
    setRateAmount('0');
    setWeeklyLessonsQuota('18');
    setAssignedGrades('الصف الحادي عشر');
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(teacher: Teacher) {
    setEditingTeacher(teacher);
    setFullName(teacher.fullName);
    setBranchId(teacher.branchId);
    setDepartment(teacher.department);
    setSubject(teacher.subject);
    setPhone(teacher.phone);
    setMonthlySalary(String(teacher.monthlySalary));
    setStatus(teacher.status);
    setStaffCategory(teacher.staffCategory ?? 'permanent_teacher');
    setPayModel(teacher.payModel ?? 'monthly_salary');
    setRateAmount(String(teacher.rateAmount ?? 0));
    setWeeklyLessonsQuota(String(teacher.weeklyLessonsQuota ?? 18));
    setAssignedGrades(teacher.assignedGrades ?? 'عام');
    setFormError('');
    setModalOpen(true);
  }

  function openSessionModal(teacher: Teacher) {
    setSessionTeacher(teacher);
    const today = new Date().toISOString().slice(0, 10);
    setSessionKey(`${today}-P${(teacher.completedLessons ?? 0) + 1}`);
    setSessionKind('completed');
    setSessionNote('');
    setSessionError('');
    setSessionSuccess('');
  }

  async function handleLogSessionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionTeacher) return;
    setSessionError('');
    setSessionSuccess('');
    setSessionSubmitting(true);
    try {
      await onLogStaffSession(sessionTeacher.id, {
        sessionKey: sessionKey.trim(),
        kind: sessionKind,
        note: sessionNote.trim() || undefined,
      });
      setSessionSuccess(`تم توثيق (${sessionKey.trim()}) واحتساب الأجر وتحديث الرصيد بنجاح.`);
      const refreshed = data.teachers.find((t) => t.id === sessionTeacher.id);
      if (refreshed) {
        setSessionTeacher({
          ...refreshed,
          loggedSessionKeys: [...(refreshed.loggedSessionKeys ?? []), sessionKey.trim()],
        });
      }
    } catch (err) {
      setSessionError(err instanceof Error ? err.message : 'تعذر تسجيل الحصة أو المهمة.');
    } finally {
      setSessionSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = {
        fullName,
        branchId,
        department,
        subject,
        phone,
        monthlySalary: Number(monthlySalary) || 0,
        status,
        staffCategory,
        payModel,
        rateAmount: Number(rateAmount) || 0,
        weeklyLessonsQuota: Number(weeklyLessonsQuota) || 18,
        assignedGrades,
      };
      if (editingTeacher) {
        await onUpdateTeacher(editingTeacher.id, payload);
      } else {
        await onCreateTeacher(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ بيانات عضو الكادر.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            إدارة الكادر الإداري والتدريسي واحتساب الحصص والمستحقات
          </h2>
          <p className="text-xs text-slate-500">
            10 أنواع وظيفية و6 أنظمة احتساب (راتب ثابت، عقد، حصة، ساعة، مهمة، مراقبة امتحان) مع منع الاحتساب المكرر
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPayrollStatementOpen(true)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4 text-teal-700" />
            <span>مسيّر المستحقات وكشف الصرف</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>تعيين عضو كادر جديد</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم، التخصص، أو الرقم الوظيفي..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 ps-9 pe-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | StaffCategory)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            aria-label="تصفية حسب الفئة الوظيفية"
          >
            <option value="all">جميع الفئات الوظيفية (10)</option>
            {(Object.keys(STAFF_CATEGORY_LABEL) as StaffCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {STAFF_CATEGORY_LABEL[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span>
            معلق للاعتماد:{' '}
            <strong className="font-mono-nums text-amber-700">{pendingApprovalCount}</strong>
          </span>
          <span>
            إجمالي المستحقات:{' '}
            <strong className="font-mono-nums text-slate-900">
              {formatCurrency(totalPayroll, currency)}
            </strong>
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filteredTeachers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا يوجد أعضاء كادر مطابقون</p>
            <p className="mt-1 text-xs text-slate-500">أضف عضو كادر جديداً أو عدّل خيارات التصفية.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-600">
                  <th className="px-4 py-3">العضو والصفة الوظيفية</th>
                  <th className="px-4 py-3">الصفوف والمادة</th>
                  <th className="px-4 py-3">نظام الاحتساب والأجر</th>
                  <th className="px-4 py-3">سجل الحصص / المهام</th>
                  <th className="px-4 py-3">المستحق المالي والاعتماد</th>
                  <th className="px-4 py-3 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTeachers.map((teacher) => {
                  const category = teacher.staffCategory ?? 'permanent_teacher';
                  const model = teacher.payModel ?? 'monthly_salary';
                  return (
                    <tr key={teacher.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-nums text-[11px] font-bold text-slate-500">
                            {teacher.employeeCode}
                          </span>
                          <p className="font-bold text-slate-900">{teacher.fullName}</p>
                        </div>
                        <p className="mt-0.5 text-[11px] font-semibold text-blue-800">
                          {STAFF_CATEGORY_LABEL[category]} ·{' '}
                          <span className="text-slate-500 font-normal">
                            {branchNameById.get(teacher.branchId) ?? '—'}
                          </span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{teacher.subject}</p>
                        <p className="text-[11px] text-slate-500">
                          {teacher.assignedGrades ?? teacher.department} · نصاب{' '}
                          <span className="font-mono-nums">{teacher.weeklyLessonsQuota ?? 18}</span>/أسبوع
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-800">{PAY_MODEL_LABEL[model]}</p>
                        {(teacher.rateAmount ?? 0) > 0 && (
                          <p className="font-mono-nums text-[11px] text-teal-700">
                            فئة الوحدة: {formatCurrency(teacher.rateAmount ?? 0, currency)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-mono-nums">
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <span className="text-teal-700 font-semibold">
                            منفذة: {teacher.completedLessons ?? 0}
                          </span>
                          <span className="text-blue-700 font-semibold">
                            تعويض: {teacher.makeupLessons ?? 0}
                          </span>
                          <span className="text-slate-500">
                            ملغاة: {teacher.cancelledLessons ?? 0}
                          </span>
                          <span className="text-rose-700">
                            تأخر: {teacher.lateCount ?? 0}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono-nums text-sm font-bold text-slate-900">
                          {formatCurrency(teacher.monthlySalary, currency)}
                        </p>
                        {teacher.payrollApproved ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>معتمد للصرف</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onApproveStaffPayroll(teacher.id)}
                            className="mt-0.5 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            اعتماد الصرف
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openSessionModal(teacher)}
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                            title="تسجيل حصة / مهمة ومنع التكرار"
                          >
                            <Clock className="h-3 w-3" />
                            <span>تسجيل حصة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateTeacher(teacher.id, {
                                status: teacher.status === 'active' ? 'leave' : 'active',
                              })
                            }
                            className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                              teacher.status === 'active'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700'
                            }`}
                            title="تبديل حالة الدوام"
                          >
                            {TEACHER_STATUS_LABEL[teacher.status]}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(teacher)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="تعديل بيانات الكادر"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteTeacher(teacher.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            title="إزالة من السجل"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Staff Modal */}
      <Modal
        open={modalOpen}
        title={editingTeacher ? 'تعديل بيانات عضو الكادر' : 'تعيين عضو كادر إداري أو تدريسي'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">الاسم الكامل</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="أ. عبد الله العتيبي"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">نوع الوظيفة (10 فئات)</label>
              <select
                value={staffCategory}
                onChange={(e) => setStaffCategory(e.target.value as StaffCategory)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                {(Object.keys(STAFF_CATEGORY_LABEL) as StaffCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {STAFF_CATEGORY_LABEL[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">نظام الاحتساب والأجر</label>
              <select
                value={payModel}
                onChange={(e) => setPayModel(e.target.value as StaffPayModel)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                {(Object.keys(PAY_MODEL_LABEL) as StaffPayModel[]).map((m) => (
                  <option key={m} value={m}>
                    {PAY_MODEL_LABEL[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المدرسة / الفرع</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">القسم</label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المادة / التخصص</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="الفيزياء التطبيقية"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الصفوف المسندة</label>
              <input
                type="text"
                value={assignedGrades}
                onChange={(e) => setAssignedGrades(e.target.value)}
                placeholder="العاشر - الحادي عشر"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                الراتب / الرصيد ({currency})
              </label>
              <input
                type="number"
                required
                min={0}
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                أجر الحصة / الساعة ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={rateAmount}
                onChange={(e) => setRateAmount(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">النصاب الأسبوعي</label>
              <input
                type="number"
                min={0}
                value={weeklyLessonsQuota}
                onChange={(e) => setWeeklyLessonsQuota(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">رقم الجوال</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0500000000"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الحالة</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TeacherStatus)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="active">على رأس العمل</option>
                <option value="leave">إجازة</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'جاري الحفظ...' : editingTeacher ? 'حفظ التعديلات' : 'حفظ عضو الكادر'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Log Staff Session Modal (with duplicate prevention) */}
      <Modal
        open={Boolean(sessionTeacher)}
        title={`تسجيل حصة أو مهمة — ${sessionTeacher?.fullName ?? ''}`}
        onClose={() => setSessionTeacher(null)}
      >
        {sessionTeacher && (
          <form onSubmit={handleLogSessionSubmit} className="space-y-4 text-xs">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-bold text-slate-900">
                نظام الاحتساب:{' '}
                {PAY_MODEL_LABEL[sessionTeacher.payModel ?? 'monthly_salary']}
              </p>
              <p className="font-mono-nums text-slate-600">
                أجر الحصة/المهمة: {formatCurrency(sessionTeacher.rateAmount ?? 0, currency)} ·
                المستحق الحالي: {formatCurrency(sessionTeacher.monthlySalary, currency)}
              </p>
            </div>

            {sessionError && (
              <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
                {sessionError}
              </p>
            )}
            {sessionSuccess && (
              <p className="rounded border border-teal-200 bg-teal-50 px-3 py-2 font-semibold text-teal-800">
                {sessionSuccess}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  المعرف الفريد للحصة / المهمة (لمنع التكرار)
                </label>
                <input
                  type="text"
                  required
                  value={sessionKey}
                  onChange={(e) => setSessionKey(e.target.value)}
                  placeholder="2026-12-06-P1"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">نوع السجل</label>
                <select
                  value={sessionKind}
                  onChange={(e) =>
                    setSessionKind(
                      e.target.value as
                        | 'completed'
                        | 'cancelled'
                        | 'makeup'
                        | 'late'
                        | 'exam_proctoring',
                    )
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {SESSION_KIND_LABELS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">ملاحظة إدارية (اختياري)</label>
              <input
                type="text"
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                placeholder="الصف العاشر — حصة الفيزياء"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>

            {(sessionTeacher.loggedSessionKeys?.length ?? 0) > 0 && (
              <div className="rounded-md border border-slate-200 p-3">
                <p className="mb-1.5 font-semibold text-slate-700">
                  الحصص المسجلة سابقاً (تُرفض تلقائياً عند تكرار نفس الرمز):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {sessionTeacher.loggedSessionKeys?.map((k) => (
                    <span
                      key={k}
                      className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono-nums text-[11px] text-slate-700"
                    >
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setSessionTeacher(null)}
                className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
              >
                إغلاق
              </button>
              <button
                type="submit"
                disabled={sessionSubmitting}
                className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {sessionSubmitting ? 'جاري التوثيق...' : 'تسجيل واحتساب الحصة'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Payroll Dues Statement Modal */}
      <Modal
        open={payrollStatementOpen}
        title="كشف مستحقات الكادر واعتماد الصرف الشهري"
        onClose={() => setPayrollStatementOpen(false)}
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
            <div>
              <p className="font-bold text-slate-900">
                إجمالي المستحقات المحتسبة: {formatCurrency(totalPayroll, currency)}
              </p>
              <p className="text-[11px] text-slate-500">
                لا يُعد الصرف معتمداً إلا بعد موافقة الإدارة المحاسبية أو مدير المدرسة
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة الكشف</span>
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-200 rounded-md border border-slate-200">
            {filteredTeachers.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                <div>
                  <p className="font-bold text-slate-900">
                    {t.fullName}{' '}
                    <span className="font-mono-nums text-[11px] text-slate-500">({t.employeeCode})</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {STAFF_CATEGORY_LABEL[t.staffCategory ?? 'permanent_teacher']} ·{' '}
                    {PAY_MODEL_LABEL[t.payModel ?? 'monthly_salary']} · منفذة: {t.completedLessons ?? 0} ·
                    تعويضية: {t.makeupLessons ?? 0}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-nums font-bold text-slate-900">
                    {formatCurrency(t.monthlySalary, currency)}
                  </span>
                  {t.payrollApproved ? (
                    <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                      معتمد
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onApproveStaffPayroll(t.id)}
                      className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      اعتماد
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}

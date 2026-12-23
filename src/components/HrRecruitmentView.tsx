import {Briefcase, CheckCircle2, Plus, UserCheck, Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import {formatCurrency, TEACHER_STATUS_LABEL} from '../lib/api.ts';
import type {JobApplication, SchoolDatabase} from '../types.ts';
import {Modal} from './Modal.tsx';

interface HrRecruitmentViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateJobApplication: (
    payload: Omit<JobApplication, 'id' | 'interviewScore' | 'status' | 'appliedAt'>,
  ) => Promise<void>;
  onUpdateJobApplication: (
    id: string,
    payload: {status?: JobApplication['status']; interviewScore?: number},
  ) => Promise<void>;
}

const JOB_STATUS_LABEL: Record<JobApplication['status'], string> = {
  new: 'طلب جديد',
  interview: 'مقابلة وتقييم',
  hired: 'تم التعيين بالكادر',
  rejected: 'معتذر',
};

export function HrRecruitmentView({
  data,
  selectedBranchId,
  onCreateJobApplication,
  onUpdateJobApplication,
}: HrRecruitmentViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [modalOpen, setModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [yearsExperience, setYearsExperience] = useState('4');
  const [branchId, setBranchId] = useState(
    selectedBranchId === 'all' ? (data.branches[0]?.id ?? 'br-1') : selectedBranchId,
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const jobs =
    selectedBranchId === 'all'
      ? (data.jobApplications ?? [])
      : (data.jobApplications ?? []).filter((j) => j.branchId === selectedBranchId);
  const teachers =
    selectedBranchId === 'all'
      ? data.teachers
      : data.teachers.filter((t) => t.branchId === selectedBranchId);

  const monthlyPayroll = teachers.reduce((sum, t) => sum + t.monthlySalary, 0);
  const avgPerformance =
    teachers.length > 0
      ? Math.round(
          teachers.reduce((sum, t) => sum + (t.performanceScore ?? 90), 0) / teachers.length,
        )
      : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!applicantName.trim() || !specialty.trim()) return;
    setSubmitting(true);
    try {
      await onCreateJobApplication({
        branchId,
        applicantName: applicantName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        specialty: specialty.trim(),
        yearsExperience: Number(yearsExperience) || 1,
        notes: notes.trim(),
      });
      setModalOpen(false);
      setApplicantName('');
      setEmail('');
      setPhone('');
      setSpecialty('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">التوظيف والموارد البشرية</h2>
          <p className="text-xs text-slate-500">
            تقديم طلبات التوظيف، تقييم المقابلات، التعيين المباشر في الكادر، العقود، الإجازات والرواتب
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>تسجيل متقدم لوظيفة</span>
        </button>
      </div>

      {/* HR Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">طلبات التوظيف النشطة</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-blue-700">{jobs.length}</p>
          <p className="mt-1 text-xs text-slate-600">
            {jobs.filter((j) => j.status === 'interview').length} في مرحلة المقابلة
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">إجمالي الكادر على رأس العمل</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-slate-900">{teachers.length}</p>
          <p className="mt-1 text-xs text-teal-700 font-semibold">
            {teachers.filter((t) => t.status === 'active').length} نشط ·{' '}
            {teachers.filter((t) => t.status === 'leave').length} إجازة
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">متوسط تقييم الأداء</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-teal-700">{avgPerformance}%</p>
          <p className="mt-1 text-xs text-slate-600">مؤشر جودة التدريس والالتزام</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">كتلة الرواتب الشهرية</p>
          <p className="mt-2 font-mono-nums text-xl font-bold text-slate-900">
            {formatCurrency(monthlyPayroll, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">تشمل العقود المعتمدة في النطاق</p>
        </div>
      </section>

      {/* Applicants Pipeline */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Briefcase className="h-4 w-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">بوابة المرشحين وتقييم المقابلات</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                <th className="px-5 py-3">المتقدم</th>
                <th className="px-4 py-3">التخصص والخبرة</th>
                <th className="px-4 py-3">المدرسة / الفرع</th>
                <th className="px-4 py-3">تقييم المقابلة</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-5 py-3 text-end">قرار التوظيف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-blue-50/20">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-slate-900">{job.applicantName}</p>
                    <p className="font-mono-nums text-slate-500">
                      {job.phone} · {job.email}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-slate-800">{job.specialty}</p>
                    <p className="font-mono-nums text-slate-500">{job.yearsExperience} سنوات خبرة</p>
                  </td>
                  <td className="px-4 py-3.5 text-slate-600">
                    {branchNameById.get(job.branchId) ?? '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={job.interviewScore}
                      onChange={(e) =>
                        void onUpdateJobApplication(job.id, {
                          interviewScore: Number(e.target.value) || 0,
                        })
                      }
                      className="w-16 rounded border border-slate-300 px-2 py-1 font-mono-nums font-bold text-blue-800"
                      aria-label={`درجة مقابلة ${job.applicantName}`}
                    />
                  </td>
                  <td className="px-4 py-3.5 font-semibold">
                    <span
                      className={
                        job.status === 'hired'
                          ? 'text-teal-700'
                          : job.status === 'rejected'
                            ? 'text-rose-700'
                            : 'text-blue-700'
                      }
                    >
                      {JOB_STATUS_LABEL[job.status]}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-end">
                    {job.status !== 'hired' ? (
                      <div className="flex items-center justify-end gap-1.5">
                        {job.status === 'new' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateJobApplication(job.id, {status: 'interview'})}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            دعوة لمقابلة
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onUpdateJobApplication(job.id, {status: 'hired'})}
                          className="inline-flex items-center gap-1 rounded bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>تعيين بالكادر</span>
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>مُعيّن</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Staff Contracts, Performance & Leaves */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Users className="h-4 w-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">
            عقود الكادر التعليمي، الأداء، وأرصدة الإجازات
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                <th className="px-5 py-3">الموظف / المعلم</th>
                <th className="px-4 py-3">القسم والتخصص</th>
                <th className="px-4 py-3">انتهاء العقد</th>
                <th className="px-4 py-3">رصيد الإجازات</th>
                <th className="px-4 py-3">تقييم الأداء</th>
                <th className="px-4 py-3">الراتب الشهري</th>
                <th className="px-5 py-3">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {teachers.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <p className="font-bold text-slate-900">{t.fullName}</p>
                    <p className="font-mono-nums text-slate-500">{t.employeeCode}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {t.department} · {t.subject}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-slate-700">
                    {t.contractEndsAt ?? '2027-08-30'}
                  </td>
                  <td className="px-4 py-3 font-mono-nums font-semibold text-blue-800">
                    {t.leaveBalance ?? 21} يوم
                  </td>
                  <td className="px-4 py-3 font-mono-nums font-bold text-teal-700">
                    {t.performanceScore ?? 92}%
                  </td>
                  <td className="px-4 py-3 font-mono-nums font-semibold text-slate-900">
                    {formatCurrency(t.monthlySalary, currency)}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-700">
                    {TEACHER_STATUS_LABEL[t.status]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={modalOpen} title="تسجيل طلب توظيف إلكتروني" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">اسم المتقدم</label>
            <input
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">التخصص الأكاديمي</label>
              <input
                type="text"
                required
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">سنوات الخبرة</label>
              <input
                type="number"
                min={0}
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الهاتف</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">البريد الإلكتروني</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">المدرسة المطلوبة</label>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            >
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">ملاحظات ومؤهلات</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              {submitting ? 'جاري الحفظ...' : 'إرسال طلب التوظيف'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

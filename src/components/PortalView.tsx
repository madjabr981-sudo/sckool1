import {Award, CheckCircle2, FileText, Plus, Send, Wallet} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  CERT_TYPE_LABEL,
  formatCurrency,
  getGradeRating,
  INVOICE_STATUS_LABEL,
  PARENT_REQUEST_TYPE_LABEL,
  STUDENT_STATUS_LABEL,
} from '../lib/api.ts';
import type {ParentRequest, SchoolDatabase} from '../types.ts';

interface PortalViewProps {
  data: SchoolDatabase;
  onPayInvoice: (id: string) => Promise<void>;
  onCreateParentRequest: (payload: {
    studentId: string;
    type: ParentRequest['type'];
    title: string;
    details: string;
  }) => Promise<void>;
}

export function PortalView({data, onPayInvoice, onCreateParentRequest}: PortalViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [selectedStudentId, setSelectedStudentId] = useState(data.students[0]?.id ?? '');
  const [payingId, setPayingId] = useState<string | null>(null);

  // Parent Request Form State
  const [reqType, setReqType] = useState<ParentRequest['type']>('leave');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [sendingReq, setSendingReq] = useState(false);
  const [reqSuccess, setReqSuccess] = useState('');
  const [reqError, setReqError] = useState('');

  const student =
    data.students.find((s) => s.id === selectedStudentId) ?? data.students[0] ?? null;

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );
  const teacherNameById = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t.fullName])),
    [data.teachers],
  );
  const courseById = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c])),
    [data.courses],
  );

  if (!student) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        لا يوجد طلاب مسجلون لعرض بوابة ولي الأمر.
      </div>
    );
  }

  const siblings = data.students.filter((s) => s.guardianName === student.guardianName);
  const studentGrades = data.grades.filter((g) => g.studentId === student.id);
  const studentInvoices = data.invoices.filter((i) => i.studentId === student.id);
  const studentAttendance = data.attendance.filter((a) => a.studentId === student.id);
  const studentCerts = (data.certificates ?? []).filter((c) => c.studentId === student.id);
  const studentRequests = (data.parentRequests ?? []).filter((r) => r.studentId === student.id);
  const studentCourses = data.courses.filter(
    (c) => (c.studentIds && c.studentIds.includes(student.id)) || c.branchId === student.branchId,
  );
  const studentExams = (data.onlineExams ?? []).filter(
    (ex) => ex.branchId === student.branchId,
  );
  const relevantAnnouncements = data.announcements.filter(
    (a) =>
      (a.branchId === 'all' || a.branchId === student.branchId) &&
      (a.audience === 'all' || a.audience === 'parents' || a.audience === 'students'),
  );

  const avgScore =
    studentGrades.length > 0
      ? Math.round(
          studentGrades.reduce(
            (sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0),
            0,
          ) / studentGrades.length,
        )
      : 0;

  const presentCount = studentAttendance.filter((a) => a.status === 'present').length;
  const attendancePct =
    studentAttendance.length > 0
      ? Math.round((presentCount / studentAttendance.length) * 100)
      : 100;

  const unpaidAmount = studentInvoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, i) => sum + i.amount, 0);

  async function handleQuickPay(invoiceId: string) {
    setPayingId(invoiceId);
    setReqError('');
    try {
      await onPayInvoice(invoiceId);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'تعذر إتمام سداد الفاتورة.');
    } finally {
      setPayingId(null);
    }
  }

  async function handleSendRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqTitle.trim() || !student) return;
    setSendingReq(true);
    setReqSuccess('');
    setReqError('');
    try {
      await onCreateParentRequest({
        studentId: student.id,
        type: reqType,
        title: reqTitle.trim(),
        details: reqDetails.trim(),
      });
      setReqTitle('');
      setReqDetails('');
      setReqSuccess('تم إرسال الطلب إلى إدارة المدرسة بنجاح.');
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'تعذر إرسال الطلب لإدارة المدرسة.');
    } finally {
      setSendingReq(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Multi-Child Switcher */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">بوابة ولي الأمر والطالب المتطورة</h2>
          <p className="text-xs text-slate-500">
            متابعة عدة أبناء، الحضور والدرجات، تقديم الإجازات والموافقات، المحفظة، والشهادات الرقمية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {siblings.length > 1 &&
            siblings.map((sib) => (
              <button
                key={sib.id}
                type="button"
                onClick={() => setSelectedStudentId(sib.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  sib.id === student.id
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {sib.fullName}
              </button>
            ))}
          <select
            value={student.id}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-800 focus:outline-none"
            aria-label="اختر حساب الطالب"
          >
            {data.students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} — ولي الأمر: {s.guardianName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Student Identity + 4 Summary Metrics */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white lg:grid-cols-4 lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse">
        <div className="bg-[#0b1736] p-5 text-white">
          <p className="text-xs text-blue-300/80">بطاقة الطالب</p>
          <p className="mt-1.5 text-base font-bold text-white">{student.fullName}</p>
          <p className="mt-1 text-xs text-slate-200">
            <span className="font-mono-nums text-teal-300">{student.studentCode}</span> · {student.grade}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {branchNameById.get(student.branchId) ?? '—'} · {STUDENT_STATUS_LABEL[student.status]}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">المعدل التراكمي والمواظبة</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-blue-700">
            {avgScore}% <span className="text-sm font-semibold text-teal-700">({attendancePct}% حضور)</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {studentGrades.length} تقييمات · {presentCount}/{studentAttendance.length || 1} أيام
          </p>
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">المحفظة ونقاط التميز</p>
            <Wallet className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-teal-700">
            {formatCurrency(student.walletBalance ?? 0, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600 font-mono-nums">
            نقاط المكافآت: {student.rewardPoints ?? 0} نقطة
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">الرصيد المالي المستحق</p>
          <p
            className={`mt-2 font-mono-nums text-2xl font-bold ${
              unpaidAmount === 0 ? 'text-teal-700' : 'text-amber-700'
            }`}
          >
            {formatCurrency(unpaidAmount, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {unpaidAmount === 0 ? 'جميع الفواتير مسددة' : 'متاح للسداد الإلكتروني'}
          </p>
        </div>
      </div>

      {/* Parent Requests + Certificates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <FileText className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">
              تقديم طلبات ولي الأمر (إجازة / رحلة / شهادة / موعد معلم)
            </h3>
          </div>
          {reqSuccess && (
            <p className="rounded border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
              {reqSuccess}
            </p>
          )}
          {reqError && (
            <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {reqError}
            </p>
          )}
          <form onSubmit={handleSendRequest} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as ParentRequest['type'])}
                className="rounded-md border border-slate-300 px-3 py-2 font-semibold"
              >
                {(Object.keys(PARENT_REQUEST_TYPE_LABEL) as ParentRequest['type'][]).map((k) => (
                  <option key={k} value={k}>
                    {PARENT_REQUEST_TYPE_LABEL[k]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="عنوان الطلب أو السبب..."
                className="rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder="تفاصيل إضافية (التاريخ، اسم المعلم، أو الموافقة)..."
                className="flex-1 rounded-md border border-slate-300 px-3 py-2"
              />
              <button
                type="submit"
                disabled={sendingReq}
                className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingReq ? 'جاري الإرسال...' : 'إرسال الطلب'}</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
            {studentRequests.map((req) => (
              <div key={req.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{req.title}</p>
                  <p className="text-slate-500">
                    {PARENT_REQUEST_TYPE_LABEL[req.type]} ·{' '}
                    <span className="font-mono-nums">{req.createdAt}</span>
                  </p>
                </div>
                <span
                  className={`font-semibold ${
                    req.status === 'approved'
                      ? 'text-teal-700'
                      : req.status === 'rejected'
                        ? 'text-rose-700'
                        : 'text-amber-700'
                  }`}
                >
                  {req.status === 'approved'
                    ? 'معتمد'
                    : req.status === 'rejected'
                      ? 'مرفوض'
                      : 'قيد المراجعة'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
            <Award className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">الشهادات الموثقة والاختبارات المتاحة</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {studentCerts.map((cert) => (
              <div key={cert.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">{cert.title}</p>
                  <p className="font-mono-nums text-slate-500">
                    {CERT_TYPE_LABEL[cert.type]} · رمز التحقق: {cert.verificationCode}
                  </p>
                </div>
                <span className="font-semibold text-teal-700">موقعة إلكترونياً</span>
              </div>
            ))}
            {studentExams.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">واجب / اختبار إلكتروني: {ex.title}</p>
                  <p className="text-slate-500">
                    {courseById.get(ex.courseId)?.title ?? 'مقرر'} · المدة{' '}
                    <span className="font-mono-nums">{ex.durationMinutes}</span> دقيقة
                  </p>
                </div>
                <span className="font-mono-nums font-semibold text-blue-700">
                  {ex.questions.length} أسئلة
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Portal Grid: Grades + Invoices */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-bold text-slate-900">كشف الدرجات والتقارير</h3>
          </div>
          {studentGrades.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">لا توجد نتائج اختبارات مسجلة حالياً.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {studentGrades.map((g) => {
                const rating = getGradeRating(g.score, g.maxScore);
                return (
                  <div key={g.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {courseById.get(g.courseId)?.title ?? 'مقرر دراسي'}
                      </p>
                      <p className="text-slate-500">
                        {g.examTitle} · <span className="font-mono-nums">{g.examDate}</span>
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-mono-nums text-sm font-bold text-slate-900">
                        {g.score}/{g.maxScore}
                      </p>
                      <p className={`font-semibold ${rating.tone}`}>{rating.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-bold text-slate-900">الرسوم الدراسية والسداد</h3>
          </div>
          {studentInvoices.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">لا توجد مطالبات مالية على حساب الطالب.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {studentInvoices.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{inv.title}</p>
                    <p className="font-mono-nums text-slate-500">
                      {inv.invoiceNumber} · استحقاق {inv.dueDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-end">
                      <p className="font-mono-nums text-sm font-bold text-slate-900">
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
                    {inv.status !== 'paid' && (
                      <button
                        type="button"
                        disabled={payingId === inv.id}
                        onClick={() => void handleQuickPay(inv.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{payingId === inv.id ? 'جاري السداد...' : 'سداد الآن'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Weekly Schedule + Parent Circulars */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-bold text-slate-900">الجدول الدراسي والمقررات المسجلة</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {studentCourses.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{c.title}</p>
                  <p className="text-slate-500">
                    {teacherNameById.get(c.teacherId) ?? '—'} · {c.room}
                  </p>
                </div>
                <p className="font-medium text-slate-700 shrink-0">{c.schedule}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-base font-bold text-slate-900">إشعارات وتعاميم المدرسة</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {relevantAnnouncements.slice(0, 4).map((ann) => (
              <div key={ann.id} className="px-5 py-3.5 text-xs">
                <p className="font-semibold text-slate-900">{ann.title}</p>
                <p className="mt-1 leading-relaxed text-slate-600">{ann.body}</p>
                <p className="mt-1.5 font-mono-nums text-[11px] text-slate-400">{ann.createdAt}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

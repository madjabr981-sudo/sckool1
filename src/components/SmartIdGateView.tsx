import {AlertTriangle, CheckCircle2, Printer, QrCode, ShieldCheck} from 'lucide-react';
import QRCode from 'qrcode';
import {useEffect, useMemo, useState} from 'react';
import type {GateLog, SchoolDatabase} from '../types.ts';

interface SmartIdGateViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateGateLog: (payload: {
    studentCodeOrId: string;
    direction: 'in' | 'out';
    pickupPerson: string;
  }) => Promise<GateLog>;
}

function QrCanvasImage({value, label}: {value: string; label: string}) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(value, {width: 140, margin: 1}).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [value]);

  if (!src) {
    return <div className="h-24 w-24 rounded border border-slate-200 bg-slate-100" />;
  }
  return <img src={src} alt={label} className="h-24 w-24 rounded border border-slate-200 bg-white p-1" />;
}

export function SmartIdGateView({
  data,
  selectedBranchId,
  onCreateGateLog,
}: SmartIdGateViewProps) {
  const [tab, setTab] = useState<'gate' | 'student_cards' | 'staff_cards'>('gate');
  const [scanCode, setScanCode] = useState(data.students[0]?.studentCode ?? '');
  const [direction, setDirection] = useState<'in' | 'out'>('out');
  const [pickupPerson, setPickupPerson] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastLog, setLastLog] = useState<GateLog | null>(null);
  const [error, setError] = useState('');

  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const visibleStudents = useMemo(
    () =>
      data.students.filter((s) => selectedBranchId === 'all' || s.branchId === selectedBranchId),
    [data.students, selectedBranchId],
  );

  const visibleTeachers = useMemo(
    () =>
      data.teachers.filter((t) => selectedBranchId === 'all' || t.branchId === selectedBranchId),
    [data.teachers, selectedBranchId],
  );

  const visibleLogs = useMemo(
    () =>
      data.gateLogs.filter((l) => selectedBranchId === 'all' || l.branchId === selectedBranchId),
    [data.gateLogs, selectedBranchId],
  );

  async function handleGateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await onCreateGateLog({
        studentCodeOrId: scanCode,
        direction,
        pickupPerson,
      });
      setLastLog(created);
      setPickupPerson('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل حركة البوابة.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-lg font-bold text-slate-900">البطاقات الذكية وبوابة الدخول والخروج (QR)</h2>
          <p className="text-xs text-slate-500">
            بطاقات هوية رقمية قابلة للطباعة مع مسح QR والتحقق من المخولين باستلام الطلاب
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {(
            [
              ['gate', 'بوابة الدخول والخروج'],
              ['student_cards', 'بطاقات الطلاب QR'],
              ['staff_cards', 'بطاقات الكادر'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'gate' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Gate Scanner Panel */}
          <form
            onSubmit={handleGateSubmit}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <QrCode className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">مسح بطاقة الطالب وتسجيل الحركة</h3>
            </div>

            {error && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                رمز QR أو الرقم الأكاديمي للطالب
              </label>
              <input
                type="text"
                required
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                placeholder="STD-2601"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-600 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {visibleStudents.slice(0, 4).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScanCode(s.studentCode)}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                  >
                    {s.studentCode} · {s.fullName.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نوع الحركة</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDirection('in')}
                  className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                    direction === 'in'
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  تسجيل دخول (وصول)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('out')}
                  className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                    direction === 'out'
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  تسجيل خروج (انصراف)
                </button>
              </div>
            </div>

            {direction === 'out' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  الشخص المستلم للطالب
                </label>
                <input
                  type="text"
                  value={pickupPerson}
                  onChange={(e) => setPickupPerson(e.target.value)}
                  placeholder="اتركه فارغاً لاسم ولي الأمر أو اكتب اسم المستلم للتحقق"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'جاري التحقق والتسجيل...' : 'تأكيد حركة البوابة وإشعار ولي الأمر'}
            </button>

            {lastLog && (
              <div
                className={`rounded-md border p-3 text-xs ${
                  lastLog.authorized
                    ? 'border-teal-200 bg-teal-50 text-teal-900'
                    : 'border-rose-300 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold">
                  {lastLog.authorized ? (
                    <CheckCircle2 className="h-4 w-4 text-teal-700" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-700" />
                  )}
                  <span>{lastLog.note}</span>
                </div>
                <p className="mt-1 font-mono-nums text-[11px]">{lastLog.timestamp}</p>
              </div>
            )}
          </form>

          {/* Daily Gate Movement Log */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">سجل حركة الدخول والخروج اليومي</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                    <th className="px-4 py-3">الطالب</th>
                    <th className="px-4 py-3">الحركة</th>
                    <th className="px-4 py-3">المستلم / الوسيلة</th>
                    <th className="px-4 py-3">الوقت</th>
                    <th className="px-4 py-3">التحقق الأمني</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-blue-50/20">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {studentById.get(log.studentId)?.fullName ?? '—'}
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          log.direction === 'in' ? 'text-teal-700' : 'text-blue-700'
                        }`}
                      >
                        {log.direction === 'in' ? 'دخول' : 'خروج'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{log.pickupPerson}</td>
                      <td className="px-4 py-3 font-mono-nums text-slate-600">{log.timestamp}</td>
                      <td className="px-4 py-3 font-semibold">
                        <span className={log.authorized ? 'text-teal-700' : 'text-rose-700'}>
                          {log.authorized ? 'مصرح به' : 'تنبيه: غير مسجل'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {(tab === 'student_cards' || tab === 'staff_cards') && (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>طباعة البطاقات الذكية</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tab === 'student_cards'
              ? visibleStudents.map((student) => (
                  <div
                    key={student.id}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <div className="flex items-center justify-between bg-[#0b1736] px-4 py-3 text-white">
                      <div>
                        <p className="text-[11px] text-teal-300">بطاقة طالب ذكية</p>
                        <p className="text-xs font-bold">{data.companyName}</p>
                      </div>
                      <ShieldCheck className="h-4 w-4 text-teal-300" />
                    </div>
                    <div className="flex items-center justify-between gap-4 p-4">
                      <div className="space-y-1.5 text-xs">
                        <p className="text-sm font-bold text-slate-900">{student.fullName}</p>
                        <p className="font-mono-nums font-semibold text-blue-700">
                          {student.studentCode}
                        </p>
                        <p className="text-slate-600">{student.grade}</p>
                        <p className="text-[11px] text-slate-500">
                          {branchNameById.get(student.branchId) ?? '—'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          المخولون: {(student.authorizedPickups ?? [student.guardianName]).join('، ')}
                        </p>
                      </div>
                      <QrCanvasImage
                        value={`SMARTSCHOOL:STUDENT:${student.studentCode}:${student.id}`}
                        label={`QR ${student.fullName}`}
                      />
                    </div>
                  </div>
                ))
              : visibleTeachers.map((teacher) => (
                  <div
                    key={teacher.id}
                    className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <div className="flex items-center justify-between bg-blue-800 px-4 py-3 text-white">
                      <div>
                        <p className="text-[11px] text-blue-200">بطاقة كادر تعليمي</p>
                        <p className="text-xs font-bold">{data.companyName}</p>
                      </div>
                      <ShieldCheck className="h-4 w-4 text-white" />
                    </div>
                    <div className="flex items-center justify-between gap-4 p-4">
                      <div className="space-y-1.5 text-xs">
                        <p className="text-sm font-bold text-slate-900">{teacher.fullName}</p>
                        <p className="font-mono-nums font-semibold text-blue-700">
                          {teacher.employeeCode}
                        </p>
                        <p className="text-slate-600">{teacher.subject}</p>
                        <p className="text-[11px] text-slate-500">{teacher.department}</p>
                        <p className="text-[11px] text-slate-500">
                          {branchNameById.get(teacher.branchId) ?? '—'}
                        </p>
                      </div>
                      <QrCanvasImage
                        value={`SMARTSCHOOL:STAFF:${teacher.employeeCode}:${teacher.id}`}
                        label={`QR ${teacher.fullName}`}
                      />
                    </div>
                  </div>
                ))}
          </div>
        </div>
      )}
    </div>
  );
}

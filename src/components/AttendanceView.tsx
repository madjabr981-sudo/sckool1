import {Check} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import type {AttendanceStatus, SchoolDatabase} from '../types.ts';

interface AttendanceViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onSaveAttendance: (
    date: string,
    records: Array<{studentId: string; branchId: string; status: AttendanceStatus; note?: string}>,
  ) => Promise<void>;
}

export function AttendanceView({data, selectedBranchId, onSaveAttendance}: AttendanceViewProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draft, setDraft] = useState<Record<string, {status: AttendanceStatus; note: string}>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const visibleStudents = useMemo(() => {
    return data.students.filter(
      (s) =>
        s.status === 'active' &&
        (selectedBranchId === 'all' || s.branchId === selectedBranchId),
    );
  }, [data.students, selectedBranchId]);

  useEffect(() => {
    const nextDraft: Record<string, {status: AttendanceStatus; note: string}> = {};
    for (const student of visibleStudents) {
      const existing = data.attendance.find(
        (a) => a.date === date && a.studentId === student.id,
      );
      nextDraft[student.id] = {
        status: existing?.status ?? 'present',
        note: existing?.note ?? '',
      };
    }
    setDraft(nextDraft);
  }, [date, visibleStudents, data.attendance]);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  async function handleSave() {
    setSaving(true);
    setSavedNotice(false);
    try {
      const records = visibleStudents.map((student) => ({
        studentId: student.id,
        branchId: student.branchId,
        status: draft[student.id]?.status ?? 'present',
        note: draft[student.id]?.note ?? '',
      }));
      await onSaveAttendance(date, records);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">سجل الحضور والانصراف اليومي</h2>
          <p className="text-xs text-slate-500">
            تحضير الطلاب المنتظمين وتوثيق حالات التأخر والغياب لكل فرع
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono-nums text-slate-800 focus:border-blue-800 focus:outline-none"
          />
          <button
            type="button"
            disabled={saving || visibleStudents.length === 0}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Check className="h-4 w-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ كشف الحضور'}</span>
          </button>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          تم حفظ كشف الحضور ليوم {date} بنجاح.
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {visibleStudents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا يوجد طلاب منتظمون في هذا النطاق</p>
            <p className="mt-1 text-xs text-slate-500">قم بتسجيل طلاب أو اختر فرعاً آخر.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">الطالب</th>
                  <th className="px-4 py-3">الصف والفرع</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-5 py-3">ملاحظة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleStudents.map((student) => {
                  const current = draft[student.id] ?? {status: 'present', note: ''};
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900">{student.fullName}</p>
                        <p className="font-mono-nums text-[11px] text-slate-500">
                          {student.studentCode}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {student.grade} · {branchNameById.get(student.branchId) ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-1">
                          {(
                            [
                              ['present', 'حاضر'],
                              ['late', 'متأخر'],
                              ['absent', 'غائب'],
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [student.id]: {...current, status: key},
                                }))
                              }
                              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                                current.status === key
                                  ? key === 'present'
                                    ? 'bg-emerald-700 text-white'
                                    : key === 'late'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-red-700 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <input
                          type="text"
                          value={current.note}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [student.id]: {...current, note: e.target.value},
                            }))
                          }
                          placeholder="إضافة سبب أو ملاحظة..."
                          className="w-full max-w-xs rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-800 focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

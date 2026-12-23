import {Award, Plus, ShieldAlert} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {BehaviorRecord, BehaviorType, SchoolDatabase} from '../types.ts';
import {Modal} from './Modal.tsx';

interface BehaviorViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateBehavior: (payload: Omit<BehaviorRecord, 'id' | 'branchId' | 'date'>) => Promise<void>;
}

export function BehaviorView({data, selectedBranchId, onCreateBehavior}: BehaviorViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [studentId, setStudentId] = useState(data.students[0]?.id ?? '');
  const [type, setType] = useState<BehaviorType>('positive');
  const [points, setPoints] = useState('10');
  const [category, setCategory] = useState('التميز والالتزام');
  const [description, setDescription] = useState('');
  const [recordedBy, setRecordedBy] = useState('المرشد الطلابي');
  const [submitting, setSubmitting] = useState(false);

  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );

  const visibleRecords = useMemo(
    () =>
      data.behaviorRecords.filter(
        (b) => selectedBranchId === 'all' || b.branchId === selectedBranchId,
      ),
    [data.behaviorRecords, selectedBranchId],
  );

  const honorRoll = useMemo(() => {
    const scoreMap = new Map<string, number>();
    for (const s of data.students) {
      if (selectedBranchId !== 'all' && s.branchId !== selectedBranchId) continue;
      scoreMap.set(s.id, 100);
    }
    for (const r of visibleRecords) {
      if (scoreMap.has(r.studentId)) {
        scoreMap.set(r.studentId, (scoreMap.get(r.studentId) ?? 100) + r.points);
      }
    }
    return Array.from(scoreMap.entries())
      .map(([id, totalPoints]) => ({student: studentById.get(id)!, totalPoints}))
      .filter((item) => Boolean(item.student))
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 5);
  }, [data.students, visibleRecords, selectedBranchId, studentById]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateBehavior({
        studentId,
        type,
        points: Number(points) || 5,
        category,
        description,
        recordedBy,
      });
      setModalOpen(false);
      setDescription('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">السلوك والانضباط ولوحة الشرف</h2>
          <p className="text-xs text-slate-500">
            توثيق نقاط التميز والمخالفات السلوكية مع إشعار فوري لولي الأمر
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setStudentId(data.students[0]?.id ?? '');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>تسجيل ملاحظة سلوكية</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Honor Roll Leaderboard */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center gap-2 bg-[#0b1736] px-5 py-4 text-white">
            <Award className="h-4 w-4 text-amber-300" />
            <h3 className="text-sm font-bold">لوحة الشرف للطلاب المتميزين</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {honorRoll.map((entry, idx) => (
              <div key={entry.student.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md font-mono-nums text-xs font-bold ${
                      idx === 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-bold text-slate-900">{entry.student.fullName}</p>
                    <p className="text-slate-500">{entry.student.grade}</p>
                  </div>
                </div>
                <span className="font-mono-nums text-sm font-bold text-teal-700">
                  {entry.totalPoints} نقطة
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Behavior Log */}
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">سجل السلوك والمكافآت والتنبيهات</h3>
          </div>
          <div className="divide-y divide-slate-200">
            {visibleRecords.map((rec) => (
              <div key={rec.id} className="flex items-start justify-between gap-4 px-5 py-3.5 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {rec.type === 'positive' ? (
                      <Award className="h-4 w-4 text-teal-700 shrink-0" />
                    ) : (
                      <ShieldAlert className="h-4 w-4 text-rose-700 shrink-0" />
                    )}
                    <p className="font-bold text-slate-900">
                      {studentById.get(rec.studentId)?.fullName ?? '—'} · {rec.category}
                    </p>
                  </div>
                  <p className="text-slate-600">{rec.description}</p>
                  <p className="text-[11px] text-slate-400">
                    بواسطة: {rec.recordedBy} · <span className="font-mono-nums">{rec.date}</span>
                  </p>
                </div>
                <span
                  className={`font-mono-nums text-sm font-bold shrink-0 ${
                    rec.points >= 0 ? 'text-teal-700' : 'text-rose-700'
                  }`}
                >
                  {rec.points > 0 ? `+${rec.points}` : rec.points}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal open={modalOpen} title="تسجيل نقاط تشجيعية أو مخالفة" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الطالب</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">النوع</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as BehaviorType)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="positive">سلوك إيجابي / تميز</option>
                <option value="violation">مخالفة / تنبيه سلوكي</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">التصنيف</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">النقاط</label>
              <input
                type="number"
                min={1}
                required
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">التفاصيل</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">المسؤول المسجل</label>
            <input
              type="text"
              value={recordedBy}
              onChange={(e) => setRecordedBy(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              حفظ وإشعار ولي الأمر
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

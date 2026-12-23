import {Bus, Plus, Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {BusRoute, SchoolDatabase} from '../types.ts';
import {Modal} from './Modal.tsx';

interface TransportViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateBus: (payload: Omit<BusRoute, 'id' | 'status' | 'studentIds'>) => Promise<void>;
  onUpdateBus: (id: string, payload: Partial<BusRoute>) => Promise<void>;
}

export function TransportView({
  data,
  selectedBranchId,
  onCreateBus,
  onUpdateBus,
}: TransportViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [ridersBus, setRidersBus] = useState<BusRoute | null>(null);
  const [riderIds, setRiderIds] = useState<string[]>([]);

  const [busCode, setBusCode] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [routeName, setRouteName] = useState('');
  const [stops, setStops] = useState('');
  const [branchId, setBranchId] = useState(data.branches[0]?.id ?? '');
  const [departureTime, setDepartureTime] = useState('06:30 ص');
  const [submitting, setSubmitting] = useState(false);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.city])),
    [data.branches],
  );
  const studentNameById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.fullName])),
    [data.students],
  );

  const buses = useMemo(
    () =>
      data.busRoutes.filter((b) => selectedBranchId === 'all' || b.branchId === selectedBranchId),
    [data.busRoutes, selectedBranchId],
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreateBus({
        busCode,
        driverName,
        driverPhone,
        routeName,
        stops,
        branchId,
        departureTime,
      });
      setModalOpen(false);
      setBusCode('');
      setDriverName('');
      setRouteName('');
      setStops('');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveRiders() {
    if (!ridersBus) return;
    setSubmitting(true);
    try {
      await onUpdateBus(ridersBus.id, {studentIds: riderIds});
      setRidersBus(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">إدارة النقل المدرسي والحافلات</h2>
          <p className="text-xs text-slate-500">
            الحافلات والسائقون، خطوط السير والمحطات، وتسكين الطلاب ومتابعة التأخير
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة حافلة وخط سير</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {buses.map((bus) => (
          <div key={bus.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                  <Bus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{bus.routeName}</h3>
                  <p className="font-mono-nums text-xs text-slate-500">
                    {bus.busCode} · {branchNameById.get(bus.branchId) ?? '—'} · الانطلاق{' '}
                    {bus.departureTime}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void onUpdateBus(bus.id, {
                    status: bus.status === 'on_time' ? 'delayed' : 'on_time',
                  })
                }
                className={`text-xs font-bold underline-offset-4 hover:underline ${
                  bus.status === 'on_time' ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                {bus.status === 'on_time' ? 'في الموعد' : 'متأخر عن الجدول'}
              </button>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <p>
                السائق: <strong className="text-slate-900">{bus.driverName}</strong> ·{' '}
                <span className="font-mono-nums">{bus.driverPhone}</span>
              </p>
              <p>المحطات: {bus.stops}</p>
              <p>
                الطلاب المسجلون ({bus.studentIds.length}):{' '}
                <span className="text-slate-800">
                  {bus.studentIds.map((id) => studentNameById.get(id)).filter(Boolean).join('، ') ||
                    'لم يسجل طلاب بعد'}
                </span>
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setRidersBus(bus);
                  setRiderIds(bus.studentIds);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50/60 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                <Users className="h-3.5 w-3.5" />
                <span>تسكين طلاب الحافلة</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} title="إضافة حافلة وخط نقل" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">رمز الحافلة</label>
              <input
                type="text"
                required
                value={busCode}
                onChange={(e) => setBusCode(e.target.value)}
                placeholder="BUS-RYD-03"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الفرع</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم خط السير</label>
            <input
              type="text"
              required
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">اسم السائق</label>
              <input
                type="text"
                required
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">جوال السائق</label>
              <input
                type="text"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">موعد الانطلاق</label>
              <input
                type="text"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">المحطات الرئيسية</label>
            <input
              type="text"
              value={stops}
              onChange={(e) => setStops(e.target.value)}
              placeholder="حي الملقا · حي الصحافة · المدرسة"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none"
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
              حفظ الحافلة
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(ridersBus)}
        title={ridersBus ? `تسكين ركاب ${ridersBus.busCode}` : ''}
        onClose={() => setRidersBus(null)}
      >
        <div className="space-y-4">
          <div className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded border border-slate-200">
            {data.students.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center justify-between px-4 py-2 text-xs">
                <span>
                  {s.fullName} ({s.grade})
                </span>
                <input
                  type="checkbox"
                  checked={riderIds.includes(s.id)}
                  onChange={() =>
                    setRiderIds((prev) =>
                      prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id],
                    )
                  }
                  className="accent-blue-700"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setRidersBus(null)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveRiders()}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              حفظ الركاب
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

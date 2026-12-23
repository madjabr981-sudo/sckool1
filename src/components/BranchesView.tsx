import {Building2, Pencil, Plus, Trash2} from 'lucide-react';
import {useState} from 'react';
import {BRANCH_STATUS_LABEL, formatCurrency, SUBSCRIPTION_PLAN_LABEL} from '../lib/api.ts';
import type {Branch, SchoolDatabase, SubscriptionPlan} from '../types.ts';
import {Modal} from './Modal.tsx';

interface BranchesViewProps {
  data: SchoolDatabase;
  onCreateBranch: (payload: Omit<Branch, 'id'>) => Promise<void>;
  onUpdateBranch: (id: string, payload: Partial<Branch>) => Promise<void>;
  onDeleteBranch?: (id: string) => Promise<void>;
  onSelectBranchFilter: (branchId: string) => void;
}

export function BranchesView({
  data,
  onCreateBranch,
  onUpdateBranch,
  onDeleteBranch,
  onSelectBranchFilter,
}: BranchesViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [director, setDirector] = useState('');
  const [phone, setPhone] = useState('');
  const [capacity, setCapacity] = useState('350');
  const [status, setStatus] = useState<Branch['status']>('active');
  const [subscriptionPlan, setSubscriptionPlan] = useState<SubscriptionPlan>('pro');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  function openCreate() {
    setEditingBranch(null);
    setName('');
    setCity('');
    setDirector('');
    setPhone('');
    setCapacity('350');
    setStatus('active');
    setSubscriptionPlan('pro');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(branch: Branch) {
    setEditingBranch(branch);
    setName(branch.name);
    setCity(branch.city);
    setDirector(branch.director);
    setPhone(branch.phone);
    setCapacity(String(branch.capacity));
    setStatus(branch.status);
    setSubscriptionPlan(branch.subscriptionPlan ?? 'starter');
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingBranch) {
        await onUpdateBranch(editingBranch.id, {
          name,
          city,
          director,
          phone,
          capacity: Number(capacity) || 300,
          status,
          subscriptionPlan,
        });
      } else {
        await onCreateBranch({
          name,
          city,
          director,
          phone,
          capacity: Number(capacity) || 300,
          status,
          subscriptionPlan,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر حفظ بيانات الفرع.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">فروع الشركة والأكاديميات</h2>
          <p className="text-xs text-slate-500">
            إدارة المراكز التعليمية، الطاقة الاستيعابية، ومديري الفروع
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة فرع جديد</span>
        </button>
      </div>

      {deleteError && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError('')}
            className="underline hover:text-rose-950"
          >
            إغلاق
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.branches.map((branch, idx) => {
          const studentsCount = data.students.filter((s) => s.branchId === branch.id).length;
          const teachersCount = data.teachers.filter((t) => t.branchId === branch.id).length;
          const coursesCount = data.courses.filter((c) => c.branchId === branch.id).length;
          const revenue = data.invoices
            .filter((i) => i.branchId === branch.id && i.status === 'paid')
            .reduce((sum, i) => sum + i.amount, 0);
          const occupancyPct = Math.min(
            100,
            Math.round((studentsCount / Math.max(1, branch.capacity)) * 100),
          );
          const iconTone =
            idx % 3 === 0
              ? 'bg-blue-50 text-blue-700 border-blue-100'
              : idx % 3 === 1
                ? 'bg-teal-50 text-teal-700 border-teal-100'
                : 'bg-indigo-50 text-indigo-700 border-indigo-100';

          return (
            <div
              key={branch.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${iconTone}`}
                    >
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{branch.name}</h3>
                      <p className="text-xs font-medium text-blue-700">{branch.city}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(branch)}
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      title="تعديل بيانات الفرع"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {onDeleteBranch && data.branches.length > 1 && (
                      confirmDeleteId === branch.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            setDeleteError('');
                            try {
                              await onDeleteBranch(branch.id);
                              setConfirmDeleteId(null);
                            } catch (err) {
                              setDeleteError(
                                err instanceof Error ? err.message : 'تعذر حذف المدرسة / الفرع.',
                              );
                            }
                          }}
                          className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                        >
                          تأكيد الحذف
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(branch.id)}
                          className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          title="حذف المدرسة / الفرع"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>مدير الفرع</span>
                    <span className="font-semibold text-slate-900">{branch.director}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>الهاتف</span>
                    <span className="font-mono-nums text-slate-900">{branch.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>الإيراد المحصل</span>
                    <span className="font-mono-nums font-semibold text-teal-700">
                      {formatCurrency(revenue, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>حالة التشغيل</span>
                    <span
                      className={`font-semibold ${
                        branch.status === 'active' ? 'text-teal-700' : 'text-amber-700'
                      }`}
                    >
                      {BRANCH_STATUS_LABEL[branch.status]}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>باقة الاشتراك</span>
                    <span className="font-semibold text-blue-800">
                      {SUBSCRIPTION_PLAN_LABEL[branch.subscriptionPlan ?? 'starter']}
                      {branch.licenseExpiresAt ? (
                        <span className="font-mono-nums font-normal text-slate-500">
                          {' '}· حتى {branch.licenseExpiresAt}
                        </span>
                      ) : null}
                    </span>
                  </div>
                </div>

                {/* Capacity Bar */}
                <div className="mt-4 space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>إشغال المقاعد</span>
                    <span className="font-mono-nums">
                      {studentsCount} / {branch.capacity} ({occupancyPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className={`h-full ${occupancyPct > 85 ? 'bg-amber-500' : 'bg-teal-600'}`}
                      style={{width: `${occupancyPct}%`}}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-200 border-t border-slate-200 pt-3 text-center">
                  <div>
                    <p className="font-mono-nums text-base font-bold text-slate-900">{studentsCount}</p>
                    <p className="text-[11px] text-slate-500">طالب</p>
                  </div>
                  <div>
                    <p className="font-mono-nums text-base font-bold text-slate-900">{teachersCount}</p>
                    <p className="text-[11px] text-slate-500">معلم</p>
                  </div>
                  <div>
                    <p className="font-mono-nums text-base font-bold text-slate-900">{coursesCount}</p>
                    <p className="text-[11px] text-slate-500">برنامج</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectBranchFilter(branch.id)}
                  className="w-full rounded-md border border-blue-200 bg-blue-50/50 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100/70"
                >
                  تصفية النظام على هذا الفرع
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        title={editingBranch ? 'تعديل بيانات الفرع' : 'إضافة فرع تعليمي جديد'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">اسم الفرع</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: أكاديمية الآفاق - فرع الخبر"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">المدينة</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="الخبر"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                الطاقة الاستيعابية
              </label>
              <input
                type="number"
                min={10}
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">مدير الفرع</label>
              <input
                type="text"
                required
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="أ. محمد العبد الله"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">رقم التواصل</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0500000000"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الحالة</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Branch['status'])}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                <option value="active">تشغيل نشط</option>
                <option value="expansion">قيد التوسع</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">باقة الاشتراك</label>
              <select
                value={subscriptionPlan}
                onChange={(e) => setSubscriptionPlan(e.target.value as SubscriptionPlan)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {(Object.keys(SUBSCRIPTION_PLAN_LABEL) as SubscriptionPlan[]).map((planKey) => (
                  <option key={planKey} value={planKey}>
                    {SUBSCRIPTION_PLAN_LABEL[planKey]}
                  </option>
                ))}
              </select>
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
              {submitting ? 'جاري الحفظ...' : 'حفظ الفرع'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

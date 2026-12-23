import {CheckCircle2, Download, FileText, Plus, Printer} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  downloadCsv,
  EXPENSE_CATEGORY_LABEL,
  formatCurrency,
  INVOICE_STATUS_LABEL,
} from '../lib/api.ts';
import type {Expense, ExpenseCategory, Invoice, InvoiceStatus, SchoolDatabase} from '../types.ts';
import {Modal} from './Modal.tsx';

interface FinanceViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateInvoice: (payload: {
    studentId: string;
    title: string;
    amount: number;
    dueDate: string;
  }) => Promise<void>;
  onPayInvoice: (id: string) => Promise<void>;
  onCreateExpense: (payload: Omit<Expense, 'id'>) => Promise<void>;
}

export function FinanceView({
  data,
  selectedBranchId,
  onCreateInvoice,
  onPayInvoice,
  onCreateExpense,
}: FinanceViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [activeTab, setActiveTab] = useState<'invoices' | 'expenses'>('invoices');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);

  const [studentId, setStudentId] = useState(data.students[0]?.id ?? '');
  const [title, setTitle] = useState('رسوم الفصل الدراسي الثاني');
  const [amount, setAmount] = useState('6500');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Expense form state
  const [expBranchId, setExpBranchId] = useState(data.branches[0]?.id ?? '');
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('maintenance');
  const [expAmount, setExpAmount] = useState('1500');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expVendor, setExpVendor] = useState('');

  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const invoices = useMemo(() => {
    return data.invoices.filter((inv) => {
      if (selectedBranchId !== 'all' && inv.branchId !== selectedBranchId) return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      return true;
    });
  }, [data.invoices, selectedBranchId, statusFilter]);

  const expenses = useMemo(() => {
    return (data.expenses ?? []).filter(
      (exp) => selectedBranchId === 'all' || exp.branchId === selectedBranchId,
    );
  }, [data.expenses, selectedBranchId]);

  const totalPaid = invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + i.amount, 0);
  const totalUnpaid = invoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, i) => sum + i.amount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalPaid - totalExpenses;

  function handleExportCsv() {
    downloadCsv(
      'tuition-invoices.csv',
      ['رقم الفاتورة', 'الطالب', 'البيان', 'الفرع', 'المبلغ', 'تاريخ الاستحقاق', 'الحالة', 'تاريخ السداد'],
      invoices.map((inv) => [
        inv.invoiceNumber,
        studentById.get(inv.studentId)?.fullName ?? '',
        inv.title,
        branchNameById.get(inv.branchId) ?? '',
        inv.amount,
        inv.dueDate,
        INVOICE_STATUS_LABEL[inv.status],
        inv.paidAt ?? '—',
      ]),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateInvoice({
        studentId,
        title,
        amount: Number(amount) || 5000,
        dueDate,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر إصدار الفاتورة.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitExpense(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateExpense({
        branchId: expBranchId,
        title: expTitle,
        category: expCategory,
        amount: Number(expAmount) || 100,
        date: expDate,
        vendor: expVendor || 'مورد معتمد',
      });
      setExpenseModalOpen(false);
      setExpTitle('');
      setExpVendor('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر تسجيل المصروف.');
    } finally {
      setSubmitting(false);
    }
  }

  const receiptStudent = receiptInvoice ? studentById.get(receiptInvoice.studentId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">الإدارة المالية والرسوم والمصروفات</h2>
          <p className="text-xs text-slate-500">
            إصدار فواتير الرسوم، متابعة المصروفات والمشتريات، وطباعة سندات القبض الرسمية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'invoices'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              فواتير الرسوم
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expenses')}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'expenses'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              المصروفات والمشتريات ({expenses.length})
            </button>
          </div>

          {activeTab === 'invoices' ? (
            <>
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
                onClick={() => {
                  setStudentId(data.students[0]?.id ?? '');
                  setFormError('');
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>إصدار فاتورة رسوم</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setExpBranchId(selectedBranchId !== 'all' ? selectedBranchId : (data.branches[0]?.id ?? ''));
                setFormError('');
                setExpenseModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>تسجيل مصروف / صيانة</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary & Filter Row */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-slate-500">الإيراد المحصل: </span>
            <span className="font-mono-nums font-bold text-teal-700">
              {formatCurrency(totalPaid, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">المصروفات التشغيلية: </span>
            <span className="font-mono-nums font-bold text-rose-700">
              {formatCurrency(totalExpenses, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">صافي الرصيد: </span>
            <span className="font-mono-nums font-bold text-blue-800">
              {formatCurrency(netBalance, currency)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">مستحقات متبقية: </span>
            <span className="font-mono-nums font-bold text-amber-700">
              {formatCurrency(totalUnpaid, currency)}
            </span>
          </div>
        </div>

        {activeTab === 'invoices' && (
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            {(
              [
                ['all', 'الكل'],
                ['paid', 'مدفوعة'],
                ['pending', 'قيد الانتظار'],
                ['overdue', 'متأخرة'],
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
        )}
      </div>

      {activeTab === 'expenses' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">البند / البيان</th>
                  <th className="px-4 py-3">التصنيف</th>
                  <th className="px-4 py-3">الفرع</th>
                  <th className="px-4 py-3">المورد / الجهة</th>
                  <th className="px-4 py-3">التاريخ</th>
                  <th className="px-5 py-3 text-end">المبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs font-semibold text-slate-900">{exp.title}</td>
                    <td className="px-4 py-3 text-xs font-medium text-blue-800">
                      {EXPENSE_CATEGORY_LABEL[exp.category]}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {branchNameById.get(exp.branchId) ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{exp.vendor}</td>
                    <td className="px-4 py-3 font-mono-nums text-xs text-slate-600">{exp.date}</td>
                    <td className="px-5 py-3 text-end font-mono-nums text-xs font-bold text-rose-700">
                      {formatCurrency(exp.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {invoices.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900">لا توجد فواتير في هذا التصنيف</p>
            <p className="mt-1 text-xs text-slate-500">يمكنك إصدار فاتورة جديدة لرسوم الطلاب.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">رقم الفاتورة</th>
                  <th className="px-4 py-3">الطالب</th>
                  <th className="px-4 py-3">البيان والفرع</th>
                  <th className="px-4 py-3">تاريخ الاستحقاق</th>
                  <th className="px-4 py-3">المبلغ</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-5 py-3 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono-nums text-xs font-semibold text-slate-700">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                      {studentById.get(inv.studentId)?.fullName ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-slate-800">{inv.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {branchNameById.get(inv.branchId) ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono-nums text-xs text-slate-600">
                      {inv.dueDate}
                    </td>
                    <td className="px-4 py-3 font-mono-nums text-xs font-bold text-slate-900">
                      {formatCurrency(inv.amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span
                        className={
                          inv.status === 'paid'
                            ? 'text-emerald-700'
                            : inv.status === 'overdue'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }
                      >
                        {INVOICE_STATUS_LABEL[inv.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-end">
                      <div className="inline-flex items-center gap-2">
                        {inv.status !== 'paid' ? (
                          <button
                            type="button"
                            onClick={() => void onPayInvoice(inv.id)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-700 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تسجيل سداد</span>
                          </button>
                        ) : (
                          <span className="font-mono-nums text-[11px] text-slate-500">
                            سدد في {inv.paidAt}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptInvoice(inv)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="معاينة وطباعة الإيصال"
                        >
                          <FileText className="h-3.5 w-3.5" />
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

      {/* Create Expense Modal */}
      <Modal
        open={expenseModalOpen}
        title="تسجيل مصروف تشغيلي / صيانة / مشتريات"
        onClose={() => setExpenseModalOpen(false)}
      >
        <form onSubmit={handleSubmitExpense} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">البيان</label>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="مثال: صيانة أجهزة التكييف في الدور الثاني"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">التصنيف</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {(Object.keys(EXPENSE_CATEGORY_LABEL) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABEL[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الفرع</label>
              <select
                value={expBranchId}
                onChange={(e) => setExpBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                المبلغ ({currency})
              </label>
              <input
                type="number"
                required
                min={1}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">التاريخ</label>
              <input
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">المورد / الجهة المنفذة</label>
            <input
              type="text"
              value={expVendor}
              onChange={(e) => setExpVendor(e.target.value)}
              placeholder="اسم الشركة أو المورد"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {submitting ? 'جاري الحفظ...' : 'حفظ المصروف'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Invoice Modal */}
      <Modal open={modalOpen} title="إصدار فاتورة رسوم دراسية" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">الطالب</label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.studentCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">بيان الفاتورة</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                المبلغ ({currency})
              </label>
              <input
                type="number"
                required
                min={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">تاريخ الاستحقاق</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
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
              {submitting ? 'جاري الإصدار...' : 'إصدار الفاتورة'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Official Receipt Modal */}
      <Modal
        open={Boolean(receiptInvoice)}
        title="سند مطالبة / إيصال رسوم رسمي"
        onClose={() => setReceiptInvoice(null)}
      >
        {receiptInvoice && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-xs">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <p className="text-sm font-bold text-slate-900">{data.companyName}</p>
                  <p className="mt-0.5 text-slate-500">
                    {branchNameById.get(receiptInvoice.branchId) ?? 'المركز الرئيسي'}
                  </p>
                  {data.settings?.taxNumber && (
                    <p className="mt-0.5 font-mono-nums text-[11px] text-slate-500">
                      الرقم الضريبي: {data.settings.taxNumber}
                    </p>
                  )}
                </div>
                <div className="text-end">
                  <p className="font-mono-nums font-bold text-slate-900">
                    {receiptInvoice.invoiceNumber}
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-700">
                    {INVOICE_STATUS_LABEL[receiptInvoice.status]}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">اسم الطالب</span>
                  <span className="font-semibold text-slate-900">
                    {receiptStudent?.fullName ?? '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ولي الأمر</span>
                  <span className="text-slate-900">{receiptStudent?.guardianName ?? '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">البيان</span>
                  <span className="font-semibold text-slate-900">{receiptInvoice.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">تاريخ الاستحقاق</span>
                  <span className="font-mono-nums text-slate-900">{receiptInvoice.dueDate}</span>
                </div>
                {receiptInvoice.paidAt && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">تاريخ السداد</span>
                    <span className="font-mono-nums text-emerald-700">{receiptInvoice.paidAt}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-900">الإجمالي المستحق</span>
                <span className="font-mono-nums text-base font-bold text-blue-900">
                  {formatCurrency(receiptInvoice.amount, currency)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة السند</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

import {CheckCircle2, Package, Plus, ShoppingBag, Truck} from 'lucide-react';
import {useMemo, useState} from 'react';
import {formatCurrency, STORE_CATEGORY_LABEL} from '../lib/api.ts';
import type {SchoolDatabase, StoreProduct} from '../types.ts';
import {Modal} from './Modal.tsx';

interface SchoolStoreViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateProduct: (payload: Omit<StoreProduct, 'id' | 'sku'>) => Promise<void>;
  onCreateOrder: (payload: {studentId: string; productId: string; quantity: number}) => Promise<void>;
  onDeliverOrder: (id: string) => Promise<void>;
}

export function SchoolStoreView({
  data,
  selectedBranchId,
  onCreateProduct,
  onCreateOrder,
  onDeliverOrder,
}: SchoolStoreViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<StoreProduct['category']>('books');
  const [price, setPrice] = useState('120');
  const [stock, setStock] = useState('30');
  const [branchId, setBranchId] = useState(
    selectedBranchId === 'all' ? (data.branches[0]?.id ?? 'br-1') : selectedBranchId,
  );
  const [savingProduct, setSavingProduct] = useState(false);

  // Order creation state
  const [orderStudentId, setOrderStudentId] = useState(data.students[0]?.id ?? '');
  const [orderError, setOrderError] = useState('');
  const [orderNotice, setOrderNotice] = useState('');

  const products =
    selectedBranchId === 'all'
      ? (data.storeProducts ?? [])
      : (data.storeProducts ?? []).filter((p) => p.branchId === selectedBranchId);
  const orders =
    selectedBranchId === 'all'
      ? (data.storeOrders ?? [])
      : (data.storeOrders ?? []).filter((o) => o.branchId === selectedBranchId);
  const students =
    selectedBranchId === 'all'
      ? data.students
      : data.students.filter((s) => s.branchId === selectedBranchId);

  const studentNameById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.fullName])),
    [data.students],
  );
  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.city])),
    [data.branches],
  );

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProduct(true);
    try {
      await onCreateProduct({
        branchId,
        name: name.trim(),
        category,
        price: Number(price) || 50,
        stock: Number(stock) || 10,
      });
      setModalOpen(false);
      setName('');
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleQuickOrder(product: StoreProduct) {
    if (!orderStudentId) return;
    setOrderError('');
    setOrderNotice('');
    try {
      await onCreateOrder({
        studentId: orderStudentId,
        productId: product.id,
        quantity: 1,
      });
      setOrderNotice(
        `تم إنشاء طلب (${product.name}) وربطه تلقائياً بفاتورة الطالب في النظام المالي.`,
      );
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'تعذر تنفيذ الطلب.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">المتجر والخدمات المدرسية</h2>
          <p className="text-xs text-slate-500">
            بيع الكتب، الزي المدرسي، والقرطاسية مع متابعة المخزون والربط التلقائي بالفواتير والتوصيل
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={orderStudentId}
            onChange={(e) => setOrderStudentId(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
            aria-label="الطالب المستفيد للطلب"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                الطلب باسم: {s.fullName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة صنف للمتجر</span>
          </button>
        </div>
      </div>

      {orderError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {orderError}
        </div>
      )}
      {orderNotice && (
        <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800">
          {orderNotice}
        </div>
      )}

      {/* Catalog Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <div
            key={product.id}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                  <Package className="h-4 w-4" />
                </div>
                <span className="font-mono-nums text-[11px] text-slate-500">{product.sku}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{product.name}</h3>
              <p className="text-xs text-slate-500">
                {STORE_CATEGORY_LABEL[product.category]} · {branchNameById.get(product.branchId) ?? 'عام'}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <div>
                <p className="font-mono-nums text-base font-bold text-slate-900">
                  {formatCurrency(product.price, currency)}
                </p>
                <p
                  className={`font-mono-nums text-[11px] font-semibold ${
                    product.stock < 15 ? 'text-rose-700' : 'text-teal-700'
                  }`}
                >
                  المخزون: {product.stock} قطعة
                </p>
              </div>
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => void handleQuickOrder(product)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>طلب وإصدار فاتورة</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Store Orders & Delivery Tracking */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Truck className="h-4 w-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">متابعة الطلبات والتوصيل</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                <th className="px-5 py-3">رقم الطلب</th>
                <th className="px-4 py-3">الطالب</th>
                <th className="px-4 py-3">الصنف والكمية</th>
                <th className="px-4 py-3">الإجمالي</th>
                <th className="px-4 py-3">التاريخ</th>
                <th className="px-5 py-3 text-end">حالة التسليم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono-nums font-bold text-blue-800">
                    {ord.orderNumber}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {studentNameById.get(ord.studentId) ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {ord.productName} × <span className="font-mono-nums">{ord.quantity}</span>
                  </td>
                  <td className="px-4 py-3 font-mono-nums font-bold text-slate-900">
                    {formatCurrency(ord.totalAmount, currency)}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-slate-500">{ord.createdAt}</td>
                  <td className="px-5 py-3 text-end">
                    {ord.status === 'delivered' ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تم التسليم</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onDeliverOrder(ord.id)}
                        className="rounded border border-teal-300 bg-teal-50 px-3 py-1 font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        تأكيد التسليم
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={modalOpen} title="إضافة صنف جديد للمتجر المدرسي" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreateProduct} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">اسم المنتج</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StoreProduct['category'])}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              >
                <option value="books">كتب ومناهج</option>
                <option value="uniform">الزي المدرسي</option>
                <option value="stationery">قرطاسية وأدوات</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الفرع</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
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
              <label className="mb-1 block font-semibold text-slate-700">السعر</label>
              <input
                type="number"
                min={1}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الكمية بالمخزون</label>
              <input
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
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
              disabled={savingProduct}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              {savingProduct ? 'جاري الإضافة...' : 'حفظ المنتج'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

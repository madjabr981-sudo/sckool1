import {
  Award,
  CheckCircle2,
  CreditCard,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import QRCode from 'qrcode';
import {useEffect, useMemo, useState} from 'react';
import {CERT_TYPE_LABEL, formatCurrency, PARENT_REQUEST_TYPE_LABEL} from '../lib/api.ts';
import type {
  DigitalCertificate,
  ParentRequest,
  SchoolDatabase,
  WalletTransaction,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface CertificatesWalletViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onWalletTransaction: (payload: {
    studentId: string;
    type: WalletTransaction['type'];
    amount: number;
    description: string;
  }) => Promise<void>;
  onCreateCertificate: (payload: {
    studentId: string;
    type: DigitalCertificate['type'];
    title: string;
    issuedBy: string;
  }) => Promise<void>;
  onUpdateParentRequest: (id: string, status: ParentRequest['status']) => Promise<void>;
}

export function CertificatesWalletView({
  data,
  selectedBranchId,
  onWalletTransaction,
  onCreateCertificate,
  onUpdateParentRequest,
}: CertificatesWalletViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [tab, setTab] = useState<'certificates' | 'wallet'>('certificates');

  // Certificate Issuance
  const [certStudentId, setCertStudentId] = useState(data.students[0]?.id ?? '');
  const [certType, setCertType] = useState<DigitalCertificate['type']>('excellence');
  const [certTitle, setCertTitle] = useState('شهادة التفوق العلمي الفصلية');
  const [issuedBy, setIssuedBy] = useState('د. طارق المنصور — الإدارة العامة');
  const [issuing, setIssuing] = useState(false);

  // Verification Lookup
  const [verifyInput, setVerifyInput] = useState('');
  const [selectedCert, setSelectedCert] = useState<DigitalCertificate | null>(
    (data.certificates ?? [])[0] ?? null,
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [previewModalCert, setPreviewModalCert] = useState<DigitalCertificate | null>(null);

  // Wallet Transaction
  const [walletStudentId, setWalletStudentId] = useState(data.students[0]?.id ?? '');
  const [txType, setTxType] = useState<WalletTransaction['type']>('deposit');
  const [txAmount, setTxAmount] = useState('500');
  const [txDesc, setTxDesc] = useState('شحن رصيد المحفظة المدرسية');
  const [walletError, setWalletError] = useState('');
  const [savingTx, setSavingTx] = useState(false);

  const students =
    selectedBranchId === 'all'
      ? data.students
      : data.students.filter((s) => s.branchId === selectedBranchId);
  const certificates =
    selectedBranchId === 'all'
      ? (data.certificates ?? [])
      : (data.certificates ?? []).filter((c) => c.branchId === selectedBranchId);
  const walletTxs =
    selectedBranchId === 'all'
      ? (data.walletTransactions ?? [])
      : (data.walletTransactions ?? []).filter((t) => t.branchId === selectedBranchId);
  const documentRequests = (data.parentRequests ?? []).filter(
    (r) =>
      (selectedBranchId === 'all' || r.branchId === selectedBranchId) &&
      r.type === 'document_request',
  );

  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const verifiedCert = useMemo(() => {
    const q = verifyInput.trim().toLowerCase();
    if (!q) return selectedCert;
    return (
      (data.certificates ?? []).find(
        (c) =>
          c.verificationCode.toLowerCase() === q || c.certificateNumber.toLowerCase() === q,
      ) ?? null
    );
  }, [verifyInput, selectedCert, data.certificates]);

  useEffect(() => {
    const target = previewModalCert ?? verifiedCert;
    if (!target) {
      setQrDataUrl('');
      return;
    }
    const studentName = studentById.get(target.studentId)?.fullName ?? '';
    const payload = `SMART_SCHOOL_CERT|${target.certificateNumber}|${target.verificationCode}|${studentName}|${target.issuedAt}`;
    void QRCode.toDataURL(payload, {width: 140, margin: 1}).then(setQrDataUrl);
  }, [previewModalCert, verifiedCert, studentById]);

  async function handleIssueCert(e: React.FormEvent) {
    e.preventDefault();
    if (!certStudentId || !certTitle.trim()) return;
    setIssuing(true);
    try {
      await onCreateCertificate({
        studentId: certStudentId,
        type: certType,
        title: certTitle.trim(),
        issuedBy: issuedBy.trim() || 'الإدارة الأكاديمية',
      });
    } finally {
      setIssuing(false);
    }
  }

  async function handleWalletSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!walletStudentId || !txAmount) return;
    setWalletError('');
    setSavingTx(true);
    try {
      await onWalletTransaction({
        studentId: walletStudentId,
        type: txType,
        amount: Math.abs(Number(txAmount) || 0),
        description: txDesc.trim() || 'حركة مالية بالمحفظة',
      });
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : 'تعذر تنفيذ الحركة المالية.');
    } finally {
      setSavingTx(false);
    }
  }

  const activeWalletStudent = studentById.get(walletStudentId) ?? students[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            الشهادات والوثائق الرقمية والمحفظة المدرسية
          </h2>
          <p className="text-xs text-slate-500">
            إصدار وتوثيق الشهادات برمز QR وتوقيع إلكتروني، وإدارة رصيد المحفظة المدرسية والمكافآت
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('certificates')}
            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              tab === 'certificates' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            مركز الشهادات والتحقق QR
          </button>
          <button
            type="button"
            onClick={() => setTab('wallet')}
            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              tab === 'wallet' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            الهوية والمحفظة المدرسية
          </button>
        </div>
      </div>

      {tab === 'certificates' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Issue Certificate Form */}
            <form
              onSubmit={handleIssueCert}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <Award className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">إصدار شهادة أو وثيقة رقمية</h3>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">الطالب</label>
                <select
                  value={certStudentId}
                  onChange={(e) => setCertStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">نوع الوثيقة</label>
                <select
                  value={certType}
                  onChange={(e) => setCertType(e.target.value as DigitalCertificate['type'])}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                >
                  {(Object.keys(CERT_TYPE_LABEL) as DigitalCertificate['type'][]).map((k) => (
                    <option key={k} value={k}>
                      {CERT_TYPE_LABEL[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان الشهادة</label>
                <input
                  type="text"
                  required
                  value={certTitle}
                  onChange={(e) => setCertTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">جهة التوقيع والاعتماد</label>
                <input
                  type="text"
                  required
                  value={issuedBy}
                  onChange={(e) => setIssuedBy(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={issuing}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{issuing ? 'جاري الإصدار والتوقيع...' : 'إصدار مع توقيع رقمي ورمز QR'}</span>
              </button>
            </form>

            {/* Verification & QR Seal Viewer */}
            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-teal-700" />
                  <h3 className="text-sm font-bold text-slate-900">التحقق الفوري من صحة الشهادات</h3>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="أدخل رمز التحقق VRF-..."
                    className="rounded-md border border-slate-300 py-1.5 ps-8 pe-3 text-xs font-mono-nums focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              {verifiedCert ? (
                <div className="flex flex-col items-start justify-between gap-5 rounded-md border border-slate-200 bg-slate-50/70 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1.5 text-xs">
                    <p className="inline-flex items-center gap-1.5 font-bold text-teal-700">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>وثيقة أصلية موثقة وموقعة إلكترونياً</span>
                    </p>
                    <p className="text-base font-bold text-slate-900">{verifiedCert.title}</p>
                    <p className="text-slate-700">
                      الطالب:{' '}
                      <strong>
                        {studentById.get(verifiedCert.studentId)?.fullName ?? '—'}
                      </strong>{' '}
                      · {branchNameById.get(verifiedCert.branchId) ?? '—'}
                    </p>
                    <p className="font-mono-nums text-slate-600">
                      رقم الشهادة: {verifiedCert.certificateNumber} · رمز التحقق:{' '}
                      <strong className="text-blue-800">{verifiedCert.verificationCode}</strong>
                    </p>
                    <p className="text-slate-500">
                      المعتمد: {verifiedCert.issuedBy} · بتاريخ{' '}
                      <span className="font-mono-nums">{verifiedCert.issuedAt}</span>
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-2 shrink-0">
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt="QR تحقق الشهادة"
                        className="h-28 w-28 rounded border border-slate-300 bg-white p-1"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewModalCert(verifiedCert)}
                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>معاينة وطباعة</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-xs text-rose-700 font-semibold">
                  لم يتم العثور على شهادة مطابقة لرمز التحقق المدخل.
                </p>
              )}

              {/* Certificates Ledger */}
              <div className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{cert.title}</p>
                      <p className="text-slate-500">
                        {studentById.get(cert.studentId)?.fullName ?? '—'} ·{' '}
                        <span className="font-mono-nums text-blue-800">{cert.verificationCode}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyInput('');
                          setSelectedCert(cert);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>تحقق</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewModalCert(cert)}
                        className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800"
                      >
                        طباعة
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Parent Document Requests Queue */}
          {documentRequests.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">
                  طلبات الوثائق والشهادات الواردة من أولياء الأمور
                </h3>
              </div>
              <div className="divide-y divide-slate-200">
                {documentRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {req.title} — {studentById.get(req.studentId)?.fullName ?? 'طالب'}
                      </p>
                      <p className="text-slate-500">
                        {PARENT_REQUEST_TYPE_LABEL[req.type]} · {req.details}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-blue-800">
                        {req.status === 'approved'
                          ? 'معتمد'
                          : req.status === 'rejected'
                            ? 'مرفوض'
                            : 'قيد المراجعة'}
                      </span>
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void onUpdateParentRequest(req.id, 'approved')}
                          className="rounded bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800"
                        >
                          اعتماد الطلب
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Digital Wallet & Student Identity */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {/* Digital Card & Balance */}
            {activeWalletStudent && (
              <div className="rounded-lg bg-[#0b1736] p-5 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-blue-300/80">الهوية والمحفظة المدرسية الذكية</span>
                  <CreditCard className="h-4 w-4 text-teal-300" />
                </div>
                <p className="mt-2 text-base font-bold">{activeWalletStudent.fullName}</p>
                <p className="font-mono-nums text-xs text-teal-300">
                  {activeWalletStudent.studentCode} · {activeWalletStudent.grade}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
                  <div>
                    <p className="text-[11px] text-slate-400">رصيد المحفظة الحالي</p>
                    <p className="font-mono-nums text-xl font-bold text-white">
                      {formatCurrency(activeWalletStudent.walletBalance ?? 0, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">نقاط المكافآت والتميز</p>
                    <p className="font-mono-nums text-xl font-bold text-amber-300">
                      {activeWalletStudent.rewardPoints ?? 0} نقطة
                    </p>
                  </div>
                </div>
              </div>
            )}

            <form
              onSubmit={handleWalletSubmit}
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                <Wallet className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">تنفيذ حركة مالية في المحفظة</h3>
              </div>

              {walletError && (
                <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {walletError}
                </p>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">الطالب</label>
                <select
                  value={walletStudentId}
                  onChange={(e) => setWalletStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} (الرصيد: {formatCurrency(s.walletBalance ?? 0, currency)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">نوع الحركة</label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as WalletTransaction['type'])}
                    className="w-full rounded-md border border-slate-300 px-3 py-2"
                  >
                    <option value="deposit">شحن رصيد (إيداع)</option>
                    <option value="tuition">خصم رسوم دراسية</option>
                    <option value="store">مشتريات متجر / مقصف</option>
                    <option value="reward">مكافأة مالية</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">المبلغ</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">البيان</label>
                <input
                  type="text"
                  required
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>

              <button
                type="submit"
                disabled={savingTx}
                className="w-full rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {savingTx ? 'جاري التنفيذ...' : 'اعتماد الحركة في المحفظة'}
              </button>
            </form>
          </div>

          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">سجل معاملات المحافظ المدرسية</h3>
            </div>
            <div className="divide-y divide-slate-200">
              {walletTxs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {studentById.get(tx.studentId)?.fullName ?? 'طالب'} — {tx.description}
                    </p>
                    <p className="font-mono-nums text-slate-500">{tx.date}</p>
                  </div>
                  <p
                    className={`font-mono-nums text-sm font-bold ${
                      tx.amount >= 0 ? 'text-teal-700' : 'text-rose-700'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${formatCurrency(tx.amount, currency)}` : formatCurrency(tx.amount, currency)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Printable Official Digital Certificate Modal */}
      <Modal
        open={Boolean(previewModalCert)}
        title="معاينة الشهادة الرقمية المعتمدة"
        onClose={() => setPreviewModalCert(null)}
      >
        {previewModalCert && (
          <div className="space-y-4">
            <div className="rounded-lg border-2 border-[#0b1736] bg-white p-6 text-center space-y-3">
              <p className="text-xs font-bold text-blue-800">{data.companyName}</p>
              <h4 className="font-display text-lg font-bold text-slate-900">
                {previewModalCert.title}
              </h4>
              <p className="text-xs text-slate-600">تشهد الإدارة الأكاديمية بأن الطالب:</p>
              <p className="text-base font-bold text-[#0b1736]">
                {studentById.get(previewModalCert.studentId)?.fullName ?? '—'}
              </p>
              <p className="text-xs text-slate-600">
                {branchNameById.get(previewModalCert.branchId) ?? '—'} · رقم الوثيقة:{' '}
                <span className="font-mono-nums">{previewModalCert.certificateNumber}</span>
              </p>
              <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-start text-xs">
                <div>
                  <p className="font-bold text-slate-900">التوقيع الرقمي المعتمد</p>
                  <p className="text-slate-600">{previewModalCert.issuedBy}</p>
                  <p className="font-mono-nums text-blue-800">{previewModalCert.verificationCode}</p>
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="QR Certificate Seal"
                    className="h-20 w-20 rounded border border-slate-300"
                  />
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة / حفظ PDF</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

import {
  Building2,
  CheckCircle2,
  Cloud,
  CloudOff,
  Crown,
  DownloadCloud,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  Globe2,
  KeyRound,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {BRANCH_STATUS_LABEL, formatCurrency, SUBSCRIPTION_PLAN_LABEL} from '../lib/api.ts';
import type {Branch, SchoolDatabase, SchoolFeatures, SubscriptionPlan, SystemUser} from '../types.ts';
import {DevExportDiagnosticsPanel} from './DevExportDiagnosticsPanel.tsx';
import {Modal} from './Modal.tsx';

interface PlatformOwnerViewProps {
  data: SchoolDatabase;
  onCreateBranch: (payload: Omit<Branch, 'id'>) => Promise<void>;
  onUpdateBranch: (id: string, payload: Partial<Branch>) => Promise<void>;
  onDeleteBranch?: (id: string) => Promise<void>;
  onOnboardSchool?: (payload: {
    name: string;
    city: string;
    country?: string;
    director: string;
    directorEmail?: string;
    phone?: string;
    subscriptionPlan?: SubscriptionPlan;
  }) => Promise<{branch: Branch; adminUser: SystemUser; directQrPath: string}>;
  onAddPlatformOwner?: (payload: {
    fullName: string;
    username: string;
    password: string;
    email?: string;
  }) => Promise<SystemUser>;
  onTransferPlatformOwner?: (payload: {
    mode: 'replace' | 'edit';
    targetOwnerId?: string;
    removePreviousOwner?: boolean;
    fullName: string;
    username?: string;
    email?: string;
    password?: string;
  }) => Promise<{owner: SystemUser; removedOwnerId?: string}>;
  onDeletePlatformOwner?: (id: string) => Promise<void>;
  onOpenQrInstaller?: () => void;
  cloudUserEmail?: string | null;
  cloudSyncing?: boolean;
  cloudLastSync?: string | null;
  cloudError?: string | null;
  onConnectCloudSync?: () => Promise<void>;
  onConnectCloudSyncRedirect?: () => Promise<void>;
  onDisconnectCloudSync?: () => Promise<void>;
  onPushCloudSync?: () => Promise<void>;
  onPullCloudSync?: () => Promise<void>;
  onRefreshData?: () => Promise<void>;
}

const FEATURE_LABELS: Array<{key: keyof SchoolFeatures; label: string}> = [
  {key: 'aiTutor', label: 'المدرس الذكي'},
  {key: 'studio', label: 'استوديو المحتوى'},
  {key: 'virtualClass', label: 'الفصول التفاعلية'},
  {key: 'store', label: 'المتجر المدرسي'},
  {key: 'transport', label: 'النقل الذكي'},
];

export function PlatformOwnerView({
  data,
  onCreateBranch,
  onUpdateBranch,
  onDeleteBranch,
  onOnboardSchool,
  onAddPlatformOwner,
  onTransferPlatformOwner,
  onDeletePlatformOwner,
  onOpenQrInstaller,
  cloudUserEmail,
  cloudSyncing,
  cloudLastSync,
  cloudError,
  onConnectCloudSync,
  onConnectCloudSyncRedirect,
  onDisconnectCloudSync,
  onPushCloudSync,
  onPullCloudSync,
  onRefreshData,
}: PlatformOwnerViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [parentSchoolId, setParentSchoolId] = useState('');
  const [city, setCity] = useState('بغداد');
  const [country, setCountry] = useState('العراق');
  const [address, setAddress] = useState('');
  const [director, setDirector] = useState('');
  const [directorEmail, setDirectorEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [capacity, setCapacity] = useState('450');
  const [maxTeachers, setMaxTeachers] = useState('45');
  const [maxStaff, setMaxStaff] = useState('20');
  const [plan, setPlan] = useState<SubscriptionPlan>('unlimited');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [instantNotice, setInstantNotice] = useState('');

  // Platform Owner management state
  const [ownerModalMode, setOwnerModalMode] = useState<'add' | 'edit' | 'replace' | null>(null);
  const [selectedOwner, setSelectedOwner] = useState<SystemUser | null>(null);
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [removePrevOwner, setRemovePrevOwner] = useState(true);
  const [ownerSubmitting, setOwnerSubmitting] = useState(false);
  const [ownerError, setOwnerError] = useState('');
  const [ownerNotice, setOwnerNotice] = useState('');

  const platformOwners = useMemo(
    () => data.users.filter((u) => u.role === 'super_admin'),
    [data.users],
  );

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const mainSchools = useMemo(
    () => data.branches.filter((b) => !b.parentSchoolId),
    [data.branches],
  );

  const activeSchools = data.branches.filter((b) => b.status === 'active').length;
  const totalMrr = data.branches
    .filter((b) => b.status !== 'suspended')
    .reduce((sum, b) => sum + (b.monthlyFee ?? 2500), 0);
  const totalPlatformRevenue = data.invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + i.amount, 0);

  function openAddOwnerModal() {
    setOwnerError('');
    setOwnerNotice('');
    setSelectedOwner(null);
    setOwnerFullName('');
    setOwnerUsername('');
    setOwnerEmail('');
    setOwnerPassword('');
    setShowOwnerPassword(false);
    setOwnerModalMode('add');
  }

  function openChangeOwnerModal(owner: SystemUser, initialMode: 'edit' | 'replace' = 'replace') {
    setOwnerError('');
    setOwnerNotice('');
    setSelectedOwner(owner);
    setOwnerFullName(initialMode === 'edit' ? owner.fullName : '');
    setOwnerUsername(initialMode === 'edit' ? (owner.username ?? '') : '');
    setOwnerEmail(initialMode === 'edit' ? owner.email : '');
    setOwnerPassword('');
    setShowOwnerPassword(false);
    setRemovePrevOwner(true);
    setOwnerModalMode(initialMode);
  }

  async function handleOwnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOwnerError('');
    setOwnerNotice('');
    if (!ownerFullName.trim()) {
      setOwnerError('يرجى إدخال اسم مالك المنصة.');
      return;
    }
    if (ownerModalMode === 'add') {
      if (!onAddPlatformOwner) return;
      if (!ownerUsername.trim() && !ownerEmail.trim()) {
        setOwnerError('يرجى إدخال اسم الدخول أو البريد الإلكتروني.');
        return;
      }
      if (ownerPassword.length < 4) {
        setOwnerError('كلمة المرور يجب أن لا تقل عن 4 أحرف.');
        return;
      }
      setOwnerSubmitting(true);
      try {
        const created = await onAddPlatformOwner({
          fullName: ownerFullName.trim(),
          username: ownerUsername.trim() || ownerEmail.trim().split('@')[0],
          email: ownerEmail.trim() || undefined,
          password: ownerPassword,
        });
        setOwnerModalMode(null);
        setOwnerNotice(
          `تمت إضافة مالك المنصة الجديد «${created.fullName}» (@${created.username}) بنجاح.`,
        );
      } catch (err) {
        setOwnerError(err instanceof Error ? err.message : 'تعذر إضافة مالك المنصة.');
      } finally {
        setOwnerSubmitting(false);
      }
      return;
    }

    if (!onTransferPlatformOwner || !selectedOwner) return;
    if (ownerModalMode === 'replace') {
      if (!ownerUsername.trim() && !ownerEmail.trim()) {
        setOwnerError('يرجى إدخال اسم الدخول للمالك الجديد.');
        return;
      }
      if (ownerPassword.length < 4) {
        setOwnerError('يرجى إدخال كلمة مرور لا تقل عن 4 أحرف للمالك الجديد.');
        return;
      }
    } else if (ownerPassword && ownerPassword.length < 4) {
      setOwnerError('كلمة المرور يجب أن لا تقل عن 4 أحرف.');
      return;
    }

    setOwnerSubmitting(true);
    try {
      const res = await onTransferPlatformOwner({
        mode: ownerModalMode === 'edit' ? 'edit' : 'replace',
        targetOwnerId: selectedOwner.id,
        removePreviousOwner: ownerModalMode === 'replace' ? removePrevOwner : false,
        fullName: ownerFullName.trim(),
        username: ownerUsername.trim() || undefined,
        email: ownerEmail.trim() || undefined,
        ...(ownerPassword ? {password: ownerPassword} : {}),
      });
      setOwnerModalMode(null);
      setOwnerNotice(
        ownerModalMode === 'edit'
          ? `تم تحديث بيانات مالك المنصة «${res.owner.fullName}» بنجاح.`
          : `تم تغيير مالك المنصة إلى «${res.owner.fullName}»${res.removedOwnerId ? ' وحذف المالك السابق' : ''} بنجاح.`,
      );
    } catch (err) {
      setOwnerError(err instanceof Error ? err.message : 'تعذر تحديث مالك المنصة.');
    } finally {
      setOwnerSubmitting(false);
    }
  }

  async function handleDeleteOwnerClick(owner: SystemUser) {
    setOwnerError('');
    setOwnerNotice('');
    if (platformOwners.length <= 1) {
      openChangeOwnerModal(owner, 'replace');
      setOwnerError(
        'هذا هو المالك الوحيد حالياً. أدخل بيانات المالك الجديد أدناه ليتم استبداله وحذف المالك الحالي مباشرة.',
      );
      return;
    }
    if (!onDeletePlatformOwner) return;
    try {
      await onDeletePlatformOwner(owner.id);
      setOwnerNotice(`تم حذف مالك المنصة «${owner.fullName}» بنجاح.`);
    } catch (err) {
      setOwnerError(err instanceof Error ? err.message : 'تعذر حذف مالك المنصة.');
    }
  }

  function openNewSchoolModal(parentId = '') {
    setParentSchoolId(parentId);
    setSchoolCode('');
    setName('');
    setAddress('');
    setDirector('');
    setPhone('');
    setCapacity(parentId ? '300' : '450');
    setMaxTeachers(parentId ? '30' : '45');
    setMaxStaff(parentId ? '15' : '20');
    setFormError('');
    setModalOpen(true);
  }

  async function handleToggleFeature(branch: Branch, key: keyof SchoolFeatures) {
    const current: SchoolFeatures = branch.features ?? {
      aiTutor: true,
      studio: true,
      virtualClass: true,
      store: true,
      transport: true,
    };
    await onUpdateBranch(branch.id, {
      features: {...current, [key]: !current[key]},
    });
  }

  async function handleRenewLicense(branch: Branch) {
    await onUpdateBranch(branch.id, {
      status: 'active',
      licenseExpiresAt: '2028-09-01',
    });
  }

  async function handleAddSchool(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !city.trim() || !director.trim()) return;
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateBranch({
        name: name.trim(),
        schoolCode: schoolCode.trim() ? schoolCode.trim().toUpperCase() : undefined,
        parentSchoolId: parentSchoolId || undefined,
        address: address.trim() || undefined,
        city: city.trim(),
        country: country.trim(),
        director: director.trim(),
        phone: phone.trim(),
        capacity: plan === 'unlimited' ? 99999 : Number(capacity) || 400,
        maxTeachers: plan === 'unlimited' ? 99999 : Number(maxTeachers) || 40,
        maxStaff: plan === 'unlimited' ? 99999 : Number(maxStaff) || 20,
        status: 'active',
        subscriptionPlan: plan,
        unlimitedCapacity: plan === 'unlimited',
        monthlyFee:
          plan === 'unlimited' ? 7500 : plan === 'enterprise' ? 4500 : plan === 'pro' ? 2800 : 1500,
      });
      setModalOpen(false);
      setName('');
      setSchoolCode('');
      setParentSchoolId('');
      setAddress('');
      setDirector('');
      setDirectorEmail('');
      setPhone('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر تسجيل المدرسة أو الفرع.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInstantCustomerOnboard(e: React.FormEvent) {
    e.preventDefault();
    if (!onOnboardSchool || !name.trim() || !city.trim() || !director.trim()) return;
    setFormError('');
    setInstantNotice('');
    setSubmitting(true);
    try {
      const res = await onOnboardSchool({
        name: name.trim(),
        city: city.trim(),
        country: country.trim(),
        director: director.trim(),
        directorEmail: directorEmail.trim() || undefined,
        phone: phone.trim() || undefined,
        subscriptionPlan: plan,
      });
      setInstantNotice(
        `تم استقبال وتفعيل مدرسة العميل الجديد «${res.branch.name}» برمز (${res.branch.schoolCode}) وإنشاء حساب المدير فوراً بدون قيود.`,
      );
      setModalOpen(false);
      setName('');
      setDirector('');
      setDirectorEmail('');
      setPhone('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر استقبال العميل الجديد.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            لوحة مالك المنصة وإدارة المدارس والفروع (Multi-School SaaS)
          </h2>
          <p className="text-xs text-slate-500">
            إدارة ملاك المنصة (تغيير / إضافة / حذف)، استقبال عملاء ومدارس بدون حدود، وضبط الباقات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenQrInstaller && (
            <button
              type="button"
              onClick={onOpenQrInstaller}
              className="inline-flex items-center gap-2 rounded-md border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4" />
              <span>باركود تنزيل التطبيق للعملاء</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewSchoolModal('')}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>استقبال / تسجيل مدرسة جديدة</span>
          </button>
        </div>
      </div>

      {instantNotice && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />
            <span>{instantNotice}</span>
          </div>
          {onOpenQrInstaller && (
            <button
              type="button"
              onClick={onOpenQrInstaller}
              className="rounded border border-teal-400 bg-white px-3 py-1 font-bold text-teal-800 hover:bg-teal-100 shrink-0"
            >
              عرض باركود التثبيت للمدرسة
            </button>
          )}
        </div>
      )}

      {/* SaaS Platform KPIs */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">إجمالي المدارس والفروع</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-slate-900">
            {data.branches.length}
          </p>
          <p className="mt-1 text-xs text-teal-700 font-semibold">
            {activeSchools} نشطة · {data.branches.filter((b) => b.parentSchoolId).length} فروع تابعة ·{' '}
            {data.branches.filter((b) => b.status === 'suspended').length} موقوفة
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">إيراد الاشتراكات الشهري (MRR)</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-blue-700">
            {formatCurrency(totalMrr, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">اشتراكات الباقات السحابية الفعالة</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">إجمالي الطلاب على المنصة</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-slate-900">
            {data.students.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            عبر {new Set(data.branches.map((b) => b.country ?? 'العراق')).size} دول
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">حجم التحصيل المالي بالمنصة</p>
          <p className="mt-2 font-mono-nums text-2xl font-bold text-teal-700">
            {formatCurrency(totalPlatformRevenue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-600">تقارير مالية مستقلة لكل مدرسة معزولة</p>
        </div>
      </section>

      {/* Permanent Firebase Cloud Sync Card */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {cloudUserEmail ? (
              <Cloud className="h-5 w-5 text-teal-700 shrink-0" />
            ) : (
              <CloudOff className="h-5 w-5 text-slate-400 shrink-0" />
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                قاعدة البيانات السحابية الدائمة والمزامنة عبر الأجهزة (Firebase Firestore)
              </h3>
              <p className="text-[11px] text-slate-500">
                {cloudUserEmail
                  ? `متصل بالحساب السحابي (${cloudUserEmail}) · يتم حفظ البيانات تلقائياً واستعادتها عبر كل الأجهزة`
                  : 'اربط حساب Google المعتمد لتفعيل النسخ والحفظ السحابي الدائم في Firestore بالإضافة للحفظ المركزي الفوري'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {!cloudUserEmail ? (
              onConnectCloudSync && (
                <button
                  type="button"
                  disabled={cloudSyncing}
                  onClick={() => void onConnectCloudSync()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>{cloudSyncing ? 'جاري الربط...' : 'تفعيل المزامنة السحابية الدائمة'}</span>
                </button>
              )
            ) : (
              <>
                {onPushCloudSync && (
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void onPushCloudSync()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-3 py-1.5 font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>{cloudSyncing ? 'جاري المزامنة...' : 'حفظ ومزامنة السحابة الآن'}</span>
                  </button>
                )}
                {onPullCloudSync && (
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={() => void onPullCloudSync()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                  >
                    <DownloadCloud className="h-3.5 w-3.5" />
                    <span>استعادة من السحابة</span>
                  </button>
                )}
                {onDisconnectCloudSync && (
                  <button
                    type="button"
                    onClick={() => void onDisconnectCloudSync()}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    فصل الربط السحابي
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {cloudLastSync && (
          <p className="font-mono-nums text-[11px] font-semibold text-teal-700">
            آخر مزامنة سحابية ناجحة: {cloudLastSync}
          </p>
        )}
        {cloudError && (
          <div className="rounded border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 space-y-2">
            <p className="font-semibold">{cloudError}</p>
            {(cloudError.includes('popup-blocked') ||
              cloudError.includes('منبثقة') ||
              cloudError.includes('نافذة')) &&
              typeof window !== 'undefined' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`${window.location.origin}/?module=platform_owner&cloudAuth=1`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 font-bold text-white hover:bg-blue-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>فتح في نافذة مستقلة لتفعيل السحابة</span>
                  </a>
                  {onConnectCloudSyncRedirect && window.self === window.top && (
                    <button
                      type="button"
                      onClick={() => void onConnectCloudSyncRedirect()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-white px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-50"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>متابعة التفعيل عبر التوجيه المباشر</span>
                    </button>
                  )}
                </div>
              )}
          </div>
        )}
      </section>

      {/* Full App Diagnostics, Offline Multi-Device Readiness & VS Code Project Export */}
      <DevExportDiagnosticsPanel
        cloudUserEmail={cloudUserEmail}
        onRefreshData={onRefreshData}
        canExportSource={true}
      />

      {/* Platform Owners Management Section */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Crown className="h-4 w-4 text-amber-600 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                إدارة ملاك المنصة (تغيير، إضافة، وحذف المالك)
              </h3>
              <p className="text-[11px] text-slate-500">
                عيّن اسم الدخول وكلمة المرور لمالك المنصة، أضف ملاكاً جدداً، أو انقل الملكية واحذف المالك السابق بأمان
              </p>
            </div>
          </div>
          {onAddPlatformOwner && (
            <button
              type="button"
              onClick={openAddOwnerModal}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-4 w-4" />
              <span>إضافة مالك جديد</span>
            </button>
          )}
        </div>

        {ownerNotice && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-semibold text-teal-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
            <span>{ownerNotice}</span>
          </div>
        )}
        {ownerError && !ownerModalMode && (
          <div className="mx-5 mt-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {ownerError}
          </div>
        )}

        <div className="divide-y divide-slate-200">
          {platformOwners.map((owner) => (
            <div
              key={owner.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{owner.fullName}</span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      owner.isDefault
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-blue-200 bg-blue-50 text-blue-800'
                    }`}
                  >
                    {owner.isDefault ? 'مالك افتراضي' : 'مالك منصة معتمد'}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      owner.hasPassword
                        ? 'border-teal-200 bg-teal-50 text-teal-800'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }`}
                  >
                    {owner.hasPassword ? 'كلمة مرور مفعّلة' : 'بدون كلمة مرور'}
                  </span>
                </div>
                <p className="font-mono-nums text-xs text-slate-600 truncate">
                  {owner.username ? `اسم الدخول: @${owner.username} · ` : ''}
                  البريد: {owner.email}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onTransferPlatformOwner && (
                  <>
                    <button
                      type="button"
                      onClick={() => openChangeOwnerModal(owner, 'edit')}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>تعديل الاسم وكلمة المرور</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openChangeOwnerModal(owner, 'replace')}
                      className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>تغيير مالك المنصة</span>
                    </button>
                  </>
                )}
                {onDeletePlatformOwner && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteOwnerClick(owner)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف المالك</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Comparative SaaS Schools & Feature Control Matrix */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <Globe2 className="h-4 w-4 text-blue-700" />
          <h3 className="text-sm font-bold text-slate-900">
            سجل المدارس المستقلة، حدود الطاقة الاستيعابية، وإدارة التراخيص
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                <th className="px-5 py-3">المدرسة / المعرّف الفريد</th>
                <th className="px-4 py-3">حدود الطلاب والكادر</th>
                <th className="px-4 py-3">الباقة والترخيص</th>
                <th className="px-4 py-3">المزايا المفعلة</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-5 py-3 text-end">إدارة المدرسة والفرع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.branches.map((branch) => {
                const schoolStudents = data.students.filter((s) => s.branchId === branch.id).length;
                const schoolStaff = data.teachers.filter((t) => t.branchId === branch.id).length;
                const staffLimit = (branch.maxTeachers ?? 40) + (branch.maxStaff ?? 20);
                const studentPct = Math.min(
                  100,
                  Math.round((schoolStudents / Math.max(1, branch.capacity)) * 100),
                );
                const staffPct = Math.min(
                  100,
                  Math.round((schoolStaff / Math.max(1, staffLimit)) * 100),
                );
                const parentName = branch.parentSchoolId
                  ? branchNameById.get(branch.parentSchoolId)
                  : null;
                const schoolFeatures: SchoolFeatures = branch.features ?? {
                  aiTutor: true,
                  studio: true,
                  virtualClass: true,
                  store: true,
                  transport: true,
                };
                return (
                  <tr key={branch.id} className="hover:bg-blue-50/20">
                    <td className="px-5 py-3.5">
                      <div className="flex items-start gap-2.5">
                        {branch.parentSchoolId ? (
                          <GitBranch className="mt-0.5 h-4 w-4 text-teal-700 shrink-0" />
                        ) : (
                          <Building2 className="mt-0.5 h-4 w-4 text-blue-700 shrink-0" />
                        )}
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-slate-900">{branch.name}</p>
                            <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono-nums text-[10px] font-bold text-slate-700">
                              {branch.schoolCode ?? branch.id.toUpperCase()}
                            </span>
                          </div>
                          {parentName && (
                            <p className="text-[11px] font-semibold text-teal-700">
                              فرع تابع لـ: {parentName}
                            </p>
                          )}
                          <p className="text-slate-500">
                            {branch.city} ({branch.country ?? 'العراق'}) · المدير: {branch.director}
                          </p>
                          {branch.address && (
                            <p className="text-[11px] text-slate-400">{branch.address}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 min-w-[170px] space-y-2">
                      {branch.unlimitedCapacity || branch.subscriptionPlan === 'unlimited' ? (
                        <div className="rounded border border-teal-200 bg-teal-50/60 px-2.5 py-2 text-[11px]">
                          <p className="font-bold text-teal-800 flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            <span>سعة مفتوحة بدون حدود</span>
                          </p>
                          <p className="mt-0.5 font-mono-nums text-slate-700">
                            {schoolStudents} طالب · {schoolStaff} كادر مسجل
                          </p>
                        </div>
                      ) : (
                        <>
                          <div>
                            <div className="flex justify-between text-[11px] font-semibold">
                              <span className="text-slate-600">الطلاب</span>
                              <span className="font-mono-nums text-slate-900">
                                {schoolStudents} / {branch.capacity}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-100">
                              <div
                                className={`h-full ${studentPct >= 90 ? 'bg-rose-600' : 'bg-blue-700'}`}
                                style={{width: `${studentPct}%`}}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[11px] font-semibold">
                              <span className="text-slate-600">الكادر (معلم+إداري)</span>
                              <span className="font-mono-nums text-slate-900">
                                {schoolStaff} / {staffLimit}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-100">
                              <div
                                className={`h-full ${staffPct >= 90 ? 'bg-amber-600' : 'bg-teal-600'}`}
                                style={{width: `${staffPct}%`}}
                              />
                            </div>
                          </div>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3.5 space-y-1">
                      <select
                        value={branch.subscriptionPlan ?? 'starter'}
                        onChange={(e) =>
                          void onUpdateBranch(branch.id, {
                            subscriptionPlan: e.target.value as SubscriptionPlan,
                          })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-blue-800"
                        aria-label={`خطة اشتراك ${branch.name}`}
                      >
                        {(Object.keys(SUBSCRIPTION_PLAN_LABEL) as SubscriptionPlan[]).map((p) => (
                          <option key={p} value={p}>
                            {SUBSCRIPTION_PLAN_LABEL[p]}
                          </option>
                        ))}
                      </select>
                      <p className="font-mono-nums text-[11px] text-slate-500">
                        ينتهي: {branch.licenseExpiresAt ?? '2027-09-01'}
                      </p>
                      <p className="font-mono-nums text-[11px] text-slate-500">
                        الرسوم: {formatCurrency(branch.monthlyFee ?? 2500, currency)}/شهر
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {FEATURE_LABELS.map((f) => {
                          const enabled = schoolFeatures[f.key];
                          return (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => void handleToggleFeature(branch, f.key)}
                              className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                enabled
                                  ? 'border-teal-300 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-400 line-through'
                              }`}
                            >
                              {f.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      <span
                        className={
                          branch.status === 'active'
                            ? 'text-teal-700'
                            : branch.status === 'suspended'
                              ? 'text-rose-700'
                              : 'text-amber-700'
                        }
                      >
                        {BRANCH_STATUS_LABEL[branch.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {!branch.parentSchoolId && (
                          <button
                            type="button"
                            onClick={() => openNewSchoolModal(branch.id)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                            title="إضافة فرع جديد يتبع لهذه المدرسة"
                          >
                            <GitBranch className="h-3 w-3" />
                            <span>إضافة فرع</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRenewLicense(branch)}
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>تجديد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateBranch(branch.id, {
                              status: branch.status === 'suspended' ? 'active' : 'suspended',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold ${
                            branch.status === 'suspended'
                              ? 'border-teal-300 bg-teal-50 text-teal-800'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          <ShieldAlert className="h-3 w-3" />
                          <span>{branch.status === 'suspended' ? 'تفعيل' : 'إيقاف'}</span>
                        </button>
                        {onDeleteBranch && data.branches.length > 1 && (
                          <button
                            type="button"
                            onClick={() => void onDeleteBranch(branch.id)}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-white px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                            title="حذف المدرسة أو الفرع"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title={parentSchoolId ? 'إضافة فرع جديد تابع للمدرسة' : 'تسجيل مدرسة مستقلة جديدة في المنصة'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleAddSchool} className="space-y-3 text-xs">
          {formError && (
            <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                اسم المدرسة / الفرع
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={parentSchoolId ? 'مثال: فرع المنصور — بنين' : 'مثال: ثانوية النخبة الذكية'}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                الرقم التعريفي الفريد (اختياري)
              </label>
              <input
                type="text"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                placeholder="يُولّد تلقائياً مثل SCH-BGD-104"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المدرسة الأم (للفروع)</label>
              <select
                value={parentSchoolId}
                onChange={(e) => setParentSchoolId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">مدرسة مستقلة رئيسية</option>
                {mainSchools.map((m) => (
                  <option key={m.id} value={m.id}>
                    فرع تابع لـ: {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">العنوان التفصيلي</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي / الشارع"
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الدولة</label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المدينة</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">اسم مدير المدرسة</label>
              <input
                type="text"
                required
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">الهاتف</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">حد الطلاب</label>
              <input
                type="number"
                min={20}
                required
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">حد المعلمين</label>
              <input
                type="number"
                min={2}
                required
                value={maxTeachers}
                onChange={(e) => setMaxTeachers(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">حد الموظفين</label>
              <input
                type="number"
                min={2}
                required
                value={maxStaff}
                onChange={(e) => setMaxStaff(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">باقة الاشتراك</label>
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            >
              {(Object.keys(SUBSCRIPTION_PLAN_LABEL) as SubscriptionPlan[]).map((p) => (
                <option key={p} value={p}>
                  {SUBSCRIPTION_PLAN_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
            >
              إلغاء
            </button>
            {onOnboardSchool && !parentSchoolId && (
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => void handleInstantCustomerOnboard(e)}
                className="rounded-md bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
              >
                {submitting ? 'جاري التفعيل...' : 'استقبال وتفعيل فوري مع حساب مدير'}
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              {submitting ? 'جاري التسجيل...' : parentSchoolId ? 'إضافة الفرع وتفعيله' : 'تسجيل المدرسة فقط'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Change / Replace Platform Owner Modal */}
      <Modal
        open={Boolean(ownerModalMode)}
        title={
          ownerModalMode === 'add'
            ? 'إضافة مالك منصة جديد (صلاحية كاملة)'
            : ownerModalMode === 'edit'
              ? `تعديل اسم وكلمة مرور المالك — ${selectedOwner?.fullName ?? ''}`
              : `تغيير ونقل ملكية المنصة — استبدال ${selectedOwner?.fullName ?? ''}`
        }
        onClose={() => setOwnerModalMode(null)}
      >
        <form onSubmit={handleOwnerSubmit} className="space-y-4 text-xs">
          {ownerModalMode === 'replace' && (
            <div className="rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-blue-900">
              أدخل بيانات مالك المنصة الجديد (الاسم، اسم الدخول، وكلمة المرور) لنقل الصلاحية الكاملة
              إليه فوراً.
            </div>
          )}

          {ownerError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {ownerError}
            </p>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-700">اسم مالك المنصة *</label>
            <input
              type="text"
              required
              value={ownerFullName}
              onChange={(e) => setOwnerFullName(e.target.value)}
              placeholder="مثال: أ. محمد جابر — مالك المنصة"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                اسم الدخول (Username) *
              </label>
              <input
                type="text"
                dir="ltr"
                required={ownerModalMode !== 'edit'}
                value={ownerUsername}
                onChange={(e) => setOwnerUsername(e.target.value)}
                placeholder="owner.admin"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                كلمة المرور {ownerModalMode === 'edit' ? '(اتركها فارغة للإبقاء على الحالية)' : '*'}
              </label>
              <div className="relative">
                <input
                  type={showOwnerPassword ? 'text' : 'password'}
                  required={ownerModalMode !== 'edit'}
                  minLength={ownerModalMode === 'edit' && !ownerPassword ? undefined : 4}
                  value={ownerPassword}
                  onChange={(e) => setOwnerPassword(e.target.value)}
                  placeholder="4 أحرف فأكثر"
                  className="w-full rounded-md border border-slate-300 ps-3 pe-9 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowOwnerPassword((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showOwnerPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              البريد الإلكتروني (اختياري)
            </label>
            <input
              type="email"
              dir="ltr"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@school-platform.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
            />
          </div>

          {ownerModalMode === 'replace' && (
            <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={removePrevOwner}
                onChange={(e) => setRemovePrevOwner(e.target.checked)}
                className="accent-rose-600"
              />
              <span>حذف المالك السابق ({selectedOwner?.fullName}) بعد تفعيل المالك الجديد مباشرة</span>
            </label>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setOwnerModalMode(null)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={ownerSubmitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {ownerSubmitting
                ? 'جاري الحفظ...'
                : ownerModalMode === 'add'
                  ? 'إضافة المالك الجديد'
                  : ownerModalMode === 'edit'
                    ? 'حفظ التعديلات'
                    : 'تغيير المالك الآن'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

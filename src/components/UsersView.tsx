import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  UserX,
  XCircle,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {SECURITY_CATEGORY_LABEL, USER_ROLE_LABEL} from '../lib/api.ts';
import type {IsolationTestReport, SchoolDatabase, SystemUser, UserRole} from '../types.ts';
import {Modal} from './Modal.tsx';

interface UsersViewProps {
  data: SchoolDatabase;
  onCreateUser: (
    payload: Omit<SystemUser, 'id' | 'status' | 'lastLogin' | 'email'> & {
      email?: string;
      password?: string;
    },
  ) => Promise<void>;
  onUpdateUser: (id: string, payload: Partial<SystemUser> & {password?: string}) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onDeleteDefaultManagers: (replacement?: {
    fullName: string;
    username?: string;
    email?: string;
    password: string;
    branchId?: string;
  }) => Promise<{deletedIds: string[]; createdManager?: SystemUser; remainingCount: number}>;
  onResolveSecurityAlert: (id: string) => Promise<void>;
  onRunIsolationTest: () => Promise<IsolationTestReport>;
  onRevokeUserSessions?: (id: string) => Promise<void>;
  onLogoutAllDevices?: () => Promise<void>;
}

const ROLE_PERMISSIONS: Array<{role: UserRole; scope: string}> = [
  {role: 'super_admin', scope: 'صلاحية كاملة على منصة المدارس، المالية، الحماية، والإعدادات'},
  {role: 'branch_manager', scope: 'إدارة الطلاب والمعلمين والمناهج والحضور والتوظيف ضمن نطاق المدرسة المعزولة فقط'},
  {role: 'accountant', scope: 'إصدار الفواتير، تسجيل السداد، مستحقات الكادر، والتقارير المالية للمدرسة'},
  {role: 'teacher', scope: 'استوديو المحتوى، الفصول التفاعلية، منشئ الامتحانات، والمراقبة وتصحيح الأوراق'},
  {role: 'parent', scope: 'بوابة ولي الأمر المتطورة، متابعة الأبناء، الإجازات، وسداد الرسوم'},
  {role: 'student', scope: 'القاعة الامتحانية، ورقة الإجابة البيضاء، المدرس الخصوصي الذكي، والمحفظة'},
];

export function UsersView({
  data,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onDeleteDefaultManagers,
  onResolveSecurityAlert,
  onRunIsolationTest,
  onRevokeUserSessions,
  onLogoutAllDevices,
}: UsersViewProps) {
  // Create user/manager modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('branch_manager');
  const [branchId, setBranchId] = useState('all');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [maxDevices, setMaxDevices] = useState('2');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Replace / Delete default managers modal state
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [repFullName, setRepFullName] = useState('');
  const [repUsername, setRepUsername] = useState('');
  const [repPassword, setRepPassword] = useState('');
  const [showRepPassword, setShowRepPassword] = useState(false);
  const [replaceSubmitting, setReplaceSubmitting] = useState(false);
  const [replaceError, setReplaceError] = useState('');

  // Edit password / credentials modal state
  const [passwordModalUser, setPasswordModalUser] = useState<SystemUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  // Feedback & Isolation test state
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [testingIsolation, setTestingIsolation] = useState(false);
  const [isolationReport, setIsolationReport] = useState<IsolationTestReport | null>(
    data.lastIsolationTest ?? null,
  );
  const [isolationError, setIsolationError] = useState('');

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const defaultManagers = useMemo(
    () =>
      data.users.filter(
        (u) =>
          Boolean(u.isDefault) && (u.role === 'super_admin' || u.role === 'branch_manager'),
      ),
    [data.users],
  );

  const customManagers = useMemo(
    () =>
      data.users.filter(
        (u) => !u.isDefault && (u.role === 'super_admin' || u.role === 'branch_manager'),
      ),
    [data.users],
  );

  const hasCustomSuperAdmin = useMemo(
    () => data.users.some((u) => !u.isDefault && u.role === 'super_admin' && u.status === 'active'),
    [data.users],
  );

  const securityAlerts = data.securityAlerts ?? [];
  const activeReport = isolationReport ?? data.lastIsolationTest ?? null;

  function openNewManagerModal(defaultRole: UserRole = 'branch_manager') {
    setFormError('');
    setFullName('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setEmail('');
    setRole(defaultRole);
    setBranchId(defaultRole === 'super_admin' ? 'all' : (data.branches[0]?.id ?? 'all'));
    setTwoFactorEnabled(true);
    setMaxDevices('2');
    setModalOpen(true);
  }

  function openEditCredentialsModal(user: SystemUser) {
    setPasswordModalUser(user);
    setEditFullName(user.fullName);
    setEditUsername(user.username ?? '');
    setEditPassword('');
    setShowEditPassword(false);
    setEditError('');
  }

  async function handleRunIsolationSuite() {
    setTestingIsolation(true);
    setIsolationError('');
    try {
      const report = await onRunIsolationTest();
      setIsolationReport(report);
    } catch (err) {
      setIsolationError(err instanceof Error ? err.message : 'تعذر تشغيل فحص عزل المدارس.');
    } finally {
      setTestingIsolation(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setActionNotice('');
    setActionError('');
    if (!fullName.trim()) {
      setFormError('يرجى إدخال الاسم الكامل للمدير أو المستخدم.');
      return;
    }
    if (!username.trim() && !email.trim()) {
      setFormError('يرجى إدخال اسم الدخول (أو البريد الإلكتروني).');
      return;
    }
    if (!password || password.length < 4) {
      setFormError('يرجى إدخال كلمة مرور لا تقل عن 4 أحرف.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateUser({
        fullName: fullName.trim(),
        username: username.trim() || undefined,
        email: email.trim() || undefined,
        password,
        role,
        branchId,
        twoFactorEnabled,
        maxDevices: Number(maxDevices) || 2,
      });
      setModalOpen(false);
      setActionNotice(`تم إنشاء حساب «${fullName.trim()}» مع كلمة المرور بنجاح.`);
      setFullName('');
      setUsername('');
      setPassword('');
      setEmail('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSingleUser(user: SystemUser) {
    setActionError('');
    setActionNotice('');
    try {
      await onDeleteUser(user.id);
      setActionNotice(`تم حذف الحساب «${user.fullName}» بنجاح.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر حذف الحساب.');
    }
  }

  async function handleRevokeSessionsClick(user: SystemUser) {
    if (!onRevokeUserSessions) return;
    setActionError('');
    setActionNotice('');
    try {
      await onRevokeUserSessions(user.id);
      setActionNotice(`تم فصل جميع جلسات الأجهزة النشطة للحساب «${user.fullName}» بنجاح.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'تعذر فصل جلسات الأجهزة.');
    }
  }

  async function handleDeleteDefaultManagersClick() {
    setActionError('');
    setActionNotice('');
    if (hasCustomSuperAdmin) {
      try {
        const res = await onDeleteDefaultManagers();
        setActionNotice(`تم حذف ${res.deletedIds.length} من المدراء الافتراضيين بنجاح.`);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'تعذر حذف المدراء الافتراضيين.');
      }
    } else {
      setReplaceError('');
      setRepFullName('');
      setRepUsername('');
      setRepPassword('');
      setShowRepPassword(false);
      setReplaceModalOpen(true);
    }
  }

  async function handleReplaceAndDeleteDefaults(e: React.FormEvent) {
    e.preventDefault();
    setReplaceError('');
    if (!repFullName.trim()) {
      setReplaceError('يرجى إدخال اسم المدير العام الجديد.');
      return;
    }
    if (!repPassword || repPassword.length < 4) {
      setReplaceError('يرجى إدخال كلمة مرور لا تقل عن 4 أحرف.');
      return;
    }
    setReplaceSubmitting(true);
    try {
      const res = await onDeleteDefaultManagers({
        fullName: repFullName.trim(),
        username: repUsername.trim() || undefined,
        password: repPassword,
        branchId: 'all',
      });
      setReplaceModalOpen(false);
      setActionNotice(
        `تمت إضافة المدير الجديد «${res.createdManager?.fullName ?? repFullName.trim()}» وحذف ${res.deletedIds.length} من المدراء الافتراضيين بنجاح.`,
      );
    } catch (err) {
      setReplaceError(err instanceof Error ? err.message : 'تعذر استبدال وحذف المدراء الافتراضيين.');
    } finally {
      setReplaceSubmitting(false);
    }
  }

  async function handleDeleteBranchDefaultsOnly() {
    setReplaceError('');
    setReplaceSubmitting(true);
    try {
      const res = await onDeleteDefaultManagers();
      setReplaceModalOpen(false);
      setActionNotice(
        `تم حذف ${res.deletedIds.length} مدير فرع افتراضي. (تم الإبقاء على المدير العام الافتراضي لحين إضافة مدير عام جديد).`,
      );
    } catch (err) {
      setReplaceError(err instanceof Error ? err.message : 'تعذر حذف المدراء الافتراضيين.');
    } finally {
      setReplaceSubmitting(false);
    }
  }

  async function handleSaveCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordModalUser) return;
    setEditError('');
    if (!editFullName.trim()) {
      setEditError('الاسم مطلوب.');
      return;
    }
    if (editPassword && editPassword.length < 4) {
      setEditError('كلمة المرور يجب أن تكون 4 أحرف على الأقل.');
      return;
    }
    setEditSubmitting(true);
    try {
      await onUpdateUser(passwordModalUser.id, {
        fullName: editFullName.trim(),
        username: editUsername.trim() || undefined,
        ...(editPassword ? {password: editPassword} : {}),
      });
      setActionNotice(`تم تحديث بيانات وكلمة مرور «${editFullName.trim()}» بنجاح.`);
      setPasswordModalUser(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'تعذر تحديث البيانات.');
    } finally {
      setEditSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Primary Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            إدارة المدراء، الحماية الذكية، والصلاحيات
          </h2>
          <p className="text-xs text-slate-500">
            إضافة مدراء، موظفين، ومعلمين باسم دخول وكلمة مرور تعمل مركزياً عبر جميع الأجهزة، وحذف الحسابات الافتراضية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {defaultManagers.length > 0 && (
            <button
              type="button"
              onClick={() => void handleDeleteDefaultManagersClick()}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0"
            >
              <UserX className="h-4 w-4" />
              <span>حذف المدراء الافتراضيين ({defaultManagers.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewManagerModal('super_admin')}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" />
            <span>إضافة مدير جديد (اسم + كلمة مرور)</span>
          </button>
          <button
            type="button"
            onClick={() => openNewManagerModal('teacher')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة مستخدم</span>
          </button>
          {onLogoutAllDevices && (
            <button
              type="button"
              onClick={() => void onLogoutAllDevices()}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>إنهاء جلساتي من كل الأجهزة</span>
            </button>
          )}
        </div>
      </div>

      {actionNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>{actionNotice}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <XCircle className="h-4 w-4 shrink-0 text-rose-700" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Manager Summary Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-3 sm:divide-y-0 sm:divide-x rtl:sm:divide-x-reverse">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">المدراء الافتراضيون</p>
          <p className="mt-1.5 font-mono-nums text-2xl font-bold text-slate-900">
            {defaultManagers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {defaultManagers.length === 0
              ? 'تم تنظيف جميع الحسابات الإدارية الافتراضية'
              : 'حسابات مبدئية يمكن حذفها واستبدالها بمدراء جدد'}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">المدراء الجدد المعتمدون</p>
          <p className="mt-1.5 font-mono-nums text-2xl font-bold text-blue-700">
            {customManagers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            حسابات مضافة باسم دخول وكلمة مرور مشفرة
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-slate-500">إجمالي حسابات المنظومة</p>
          <p className="mt-1.5 font-mono-nums text-2xl font-bold text-teal-700">
            {data.users.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.users.filter((u) => u.hasPassword).length} حساب محمي بكلمة مرور
          </p>
        </div>
      </section>

      {/* Mobile Cards View for Users/Managers (Responsive) */}
      <div className="space-y-3 md:hidden">
        {data.users.map((user) => (
          <div
            key={user.id}
            className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-sm text-slate-900 truncate">{user.fullName}</p>
                <p className="mt-0.5 font-mono-nums text-slate-500 truncate">
                  {user.username ? `@${user.username}` : user.email}
                  {' · '}
                  {user.isDefault ? 'حساب افتراضي' : 'حساب مضاف'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteSingleUser(user)}
                className="rounded-md border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100 shrink-0"
                title="حذف الحساب"
                aria-label={`حذف ${user.fullName}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div>
                <span className="block text-slate-400">الدور</span>
                <select
                  aria-label={`دور ${user.fullName}`}
                  value={user.role}
                  onChange={(e) =>
                    void onUpdateUser(user.id, {role: e.target.value as UserRole})
                  }
                  className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800"
                >
                  {(Object.keys(USER_ROLE_LABEL) as UserRole[]).map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {USER_ROLE_LABEL[roleKey]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="block text-slate-400">النطاق</span>
                <p className="mt-2 font-semibold text-slate-800 truncate">
                  {user.branchId === 'all'
                    ? 'جميع المدارس'
                    : (branchNameById.get(user.branchId) ?? '—')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`font-semibold ${
                    user.hasPassword ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  {user.hasPassword ? 'كلمة المرور مفعّلة' : 'بدون كلمة مرور'}
                </span>
                <span className="inline-flex items-center gap-1 font-mono-nums text-[11px] text-slate-500">
                  <Smartphone className="h-3 w-3" />
                  {user.activeSessions ?? 0}/{user.maxDevices ?? 2}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditCredentialsModal(user)}
                  className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-800"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>اسم / كلمة مرور</span>
                </button>
                {onRevokeUserSessions && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeSessionsClick(user)}
                    className="rounded border border-amber-200 bg-amber-50 px-2 py-1.5 font-semibold text-amber-800"
                  >
                    فصل الأجهزة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateUser(user.id, {
                      status: user.status === 'active' ? 'disabled' : 'active',
                    })
                  }
                  className={`font-semibold px-2 py-1 ${
                    user.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {user.status === 'active' ? 'مفعّل' : 'موقوف'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop / Tablet Users & Managers Table */}
      <div className="hidden md:block overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">المستخدم / المدير</th>
                <th className="px-4 py-3">اسم الدخول والبريد</th>
                <th className="px-4 py-3">الدور الوظيفي</th>
                <th className="px-4 py-3">نطاق المدرسة / الفرع</th>
                <th className="px-4 py-3">الأجهزة النشطة</th>
                <th className="px-4 py-3">كلمة المرور</th>
                <th className="px-4 py-3">2FA</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-5 py-3 text-end">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{user.fullName}</p>
                    <p className="font-mono-nums text-[11px] text-slate-500">
                      {user.isDefault ? 'افتراضي' : 'حساب جديد'} · آخر دخول: {user.lastLogin}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-xs text-slate-700">
                    {user.username ? (
                      <p className="font-semibold text-blue-900">@{user.username}</p>
                    ) : null}
                    <p className="text-slate-500">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`دور ${user.fullName}`}
                      value={user.role}
                      onChange={(e) =>
                        void onUpdateUser(user.id, {role: e.target.value as UserRole})
                      }
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-blue-800 focus:outline-none"
                    >
                      {(Object.keys(USER_ROLE_LABEL) as UserRole[]).map((roleKey) => (
                        <option key={roleKey} value={roleKey}>
                          {USER_ROLE_LABEL[roleKey]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {user.branchId === 'all' ? 'جميع المدارس' : (branchNameById.get(user.branchId) ?? '—')}
                  </td>
                  <td className="px-4 py-3 font-mono-nums text-xs text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {user.activeSessions ?? 0} / {user.maxDevices ?? 2}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <button
                      type="button"
                      onClick={() => openEditCredentialsModal(user)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold transition-colors ${
                        user.hasPassword
                          ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>{user.hasPassword ? 'تغيير كلمة المرور' : 'تعيين كلمة مرور'}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateUser(user.id, {twoFactorEnabled: !user.twoFactorEnabled})
                      }
                      className={`text-xs font-semibold underline-offset-4 hover:underline ${
                        user.twoFactorEnabled ? 'text-teal-700' : 'text-slate-500'
                      }`}
                    >
                      {user.twoFactorEnabled ? 'مفعّلة' : 'معطّلة'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateUser(user.id, {
                          status: user.status === 'active' ? 'disabled' : 'active',
                        })
                      }
                      className={`text-xs font-semibold underline-offset-4 hover:underline ${
                        user.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {user.status === 'active' ? 'مفعّل' : 'موقوف'}
                    </button>
                  </td>
                  <td className="px-5 py-3 text-end">
                    <div className="flex items-center justify-end gap-1">
                      {onRevokeUserSessions && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeSessionsClick(user)}
                          className="rounded p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                          title="فصل جميع الأجهزة المتصلة"
                          aria-label={`فصل أجهزة ${user.fullName}`}
                        >
                          <LogOut className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteSingleUser(user)}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                        title="حذف الحساب"
                        aria-label={`حذف ${user.fullName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automated Multi-Tenant Isolation Verification Suite */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-700" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                اختبار عزل المدارس الآلي وسلامة القيود (Tenant Isolation Test)
              </h3>
              <p className="text-[11px] text-slate-500">
                يفحص عزل السجلات على الخادم، منع التعديل العابر للمدارس، منع تكرار الحصص، وقفْل التسليمات
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={testingIsolation}
            onClick={() => void handleRunIsolationSuite()}
            className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{testingIsolation ? 'جاري فحص العزل...' : 'تشغيل اختبار عزل المدارس الآلي'}</span>
          </button>
        </div>

        <div className="p-5">
          {isolationError && (
            <p className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {isolationError}
            </p>
          )}
          {!activeReport ? (
            <p className="text-xs text-slate-500">
              لم يتم تشغيل فحص العزل بعد في هذه الجلسة. اضغط على زر الاختبار للتحقق الفوري من عزل بيانات كل مدرسة.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div className="flex items-center gap-2">
                  {activeReport.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-teal-700" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-700" />
                  )}
                  <span
                    className={`font-bold ${
                      activeReport.passed ? 'text-teal-800' : 'text-rose-800'
                    }`}
                  >
                    {activeReport.passed
                      ? 'اجتازت المنصة جميع اختبارات العزل والسلامة الأمنية بنجاح'
                      : 'توجد ملاحظات تحتاج مراجعة في تقرير العزل'}
                  </span>
                </div>
                <span className="font-mono-nums text-[11px] text-slate-500">
                  آخر فحص: {activeReport.executedAt}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {activeReport.checks.map((chk) => (
                  <div
                    key={chk.name}
                    className={`rounded-md border p-3 text-xs ${
                      chk.passed
                        ? 'border-teal-200 bg-teal-50/40'
                        : 'border-rose-200 bg-rose-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{chk.name}</span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                          chk.passed
                            ? 'border-teal-300 bg-white text-teal-800'
                            : 'border-rose-300 bg-white text-rose-700'
                        }`}
                      >
                        {chk.passed ? 'ناجح' : 'فشل'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{chk.details}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Smart Security Alerts Panel */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-700" />
            <h3 className="text-sm font-bold text-slate-900">
              تنبيهات الحماية الذكية ومراقبة تجاوزات العزل والصلاحيات
            </h3>
          </div>
          <span className="font-mono-nums text-xs font-semibold text-slate-600">
            {securityAlerts.filter((a) => !a.resolved).length} تنبيهات نشطة · مهلة الخمول:{' '}
            {data.settings?.sessionTimeoutMinutes ?? 30} دقيقة
          </span>
        </div>
        <div className="divide-y divide-slate-200">
          {securityAlerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">{alert.summary}</p>
                <p className="mt-0.5 text-slate-500">
                  {SECURITY_CATEGORY_LABEL[alert.category]} · الحساب: {alert.actor} ·{' '}
                  <span className="font-mono-nums">{alert.timestamp}</span>
                </p>
              </div>
              <div className="shrink-0">
                {alert.resolved ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>تمت المعالجة</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onResolveSecurityAlert(alert.id)}
                    className="rounded border border-rose-200 bg-rose-50 px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    مراجعة وإغلاق التنبيه
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Role Matrix */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">مصفوفة الصلاحيات القياسية</h3>
        </div>
        <div className="divide-y divide-slate-200">
          {ROLE_PERMISSIONS.map((item) => (
            <div
              key={item.role}
              className="flex flex-col justify-between gap-2 px-5 py-3 text-xs sm:flex-row sm:items-center"
            >
              <span className="font-bold text-slate-900">{USER_ROLE_LABEL[item.role]}</span>
              <span className="text-slate-600">{item.scope}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Add Manager / User Modal with Name + Password */}
      <Modal
        open={modalOpen}
        title="إضافة مدير / مستخدم جديد (الاسم وكلمة المرور)"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                اسم المدير / الاسم الكامل *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: أ. محمد جابر"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                اسم الدخول (Username) *
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="mohammed.admin"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                كلمة المرور *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور (4 أحرف فأكثر)"
                  className="w-full rounded-md border border-slate-300 ps-3 pe-9 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                البريد الإلكتروني (اختياري)
              </label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@school.edu"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">الدور</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                {(Object.keys(USER_ROLE_LABEL) as UserRole[]).map((roleKey) => (
                  <option key={roleKey} value={roleKey}>
                    {USER_ROLE_LABEL[roleKey]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نطاق المدرسة / الفرع
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
              >
                <option value="all">جميع المدارس</option>
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                الحد الأقصى للأجهزة
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={maxDevices}
                onChange={(e) => setMaxDevices(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={twoFactorEnabled}
              onChange={(e) => setTwoFactorEnabled(e.target.checked)}
              className="accent-blue-700"
            />
            <span>إلزام التحقق بخطوتين (2FA) عند تسجيل الدخول</span>
          </label>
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
              {submitting ? 'جاري الإنشاء...' : 'حفظ وإنشاء الحساب'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Replace & Delete Default Managers Modal */}
      <Modal
        open={replaceModalOpen}
        title="حذف المدراء الافتراضيين وإضافة مدير جديد"
        onClose={() => setReplaceModalOpen(false)}
      >
        <form onSubmit={handleReplaceAndDeleteDefaults} className="space-y-4 text-xs">
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
            يوجد حالياً <strong>{defaultManagers.length}</strong> حسابات مدراء افتراضية. أدخل اسم
            وكلمة مرور المدير العام الجديد أدناه ليتم تفعيله وحذف جميع المدراء الافتراضيين دفعة واحدة
            بأمان.
          </div>

          {replaceError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {replaceError}
            </p>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              اسم المدير الجديد *
            </label>
            <input
              type="text"
              required
              value={repFullName}
              onChange={(e) => setRepFullName(e.target.value)}
              placeholder="مثال: م. أحمد المدير العام"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                اسم الدخول (Username)
              </label>
              <input
                type="text"
                dir="ltr"
                value={repUsername}
                onChange={(e) => setRepUsername(e.target.value)}
                placeholder="admin.new"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                كلمة المرور الجديدة *
              </label>
              <div className="relative">
                <input
                  type={showRepPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={repPassword}
                  onChange={(e) => setRepPassword(e.target.value)}
                  placeholder="4 أحرف فأكثر"
                  className="w-full rounded-md border border-slate-300 ps-3 pe-9 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRepPassword((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showRepPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={replaceSubmitting}
              onClick={() => void handleDeleteBranchDefaultsOnly()}
              className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              حذف مدراء الفروع الافتراضيين فقط
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReplaceModalOpen(false)}
                className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={replaceSubmitting}
                className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {replaceSubmitting ? 'جاري التنفيذ...' : 'إضافة المدير وحذف الافتراضيين'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Edit Credentials / Password Modal */}
      <Modal
        open={Boolean(passwordModalUser)}
        title={`تحديث الاسم وكلمة المرور — ${passwordModalUser?.fullName ?? ''}`}
        onClose={() => setPasswordModalUser(null)}
      >
        <form onSubmit={handleSaveCredentials} className="space-y-4 text-xs">
          {editError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {editError}
            </p>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">الاسم الكامل</label>
            <input
              type="text"
              required
              value={editFullName}
              onChange={(e) => setEditFullName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">اسم الدخول (Username)</label>
            <input
              type="text"
              dir="ltr"
              value={editUsername}
              onChange={(e) => setEditUsername(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              كلمة المرور الجديدة (اتركه فارغاً للإبقاء على الحالية)
            </label>
            <div className="relative">
              <input
                type={showEditPassword ? 'text' : 'password'}
                minLength={4}
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="أدخل كلمة مرور جديدة"
                className="w-full rounded-md border border-slate-300 ps-3 pe-9 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowEditPassword((v) => !v)}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="إظهار أو إخفاء كلمة المرور"
              >
                {showEditPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setPasswordModalUser(null)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={editSubmitting}
              className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {editSubmitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import {
  Award,
  BookMarked,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Bus,
  CalendarCheck,
  Cpu,
  Database,
  Eye,
  EyeOff,
  Globe2,
  GraduationCap,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCheck,
  Users,
  Video,
  WalletCards,
  X,
} from 'lucide-react';
import {Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  AppInstallQrModal,
  OfflineIndicator,
  PWAInstallHeaderButton,
  PWAInstallSidebarButton,
} from './components/AppInstallQrCenter.tsx';
import {Modal} from './components/Modal.tsx';
import type {ModuleKey} from './components/OverviewView.tsx';
import {PreferencesToolbar} from './components/PreferencesToolbar.tsx';
import {PublicCustomerPortal} from './components/PublicCustomerPortal.tsx';
import {usePWAInstall} from './hooks/usePWAInstall.ts';
import {
  api,
  ApiError,
  formatCurrency,
  getSseEventsUrl,
  setApiAuthToken,
  setApiScopeContext,
  setApiUserId,
  syncOfflineQueue,
  USER_ROLE_LABEL,
} from './lib/api.ts';
import {usePreferences} from './lib/preferences.tsx';

const AiAssistantView = lazy(() =>
  import('./components/AiAssistantView.tsx').then((m) => ({default: m.AiAssistantView})),
);
const AnnouncementsView = lazy(() =>
  import('./components/AnnouncementsView.tsx').then((m) => ({default: m.AnnouncementsView})),
);
const AttendanceView = lazy(() =>
  import('./components/AttendanceView.tsx').then((m) => ({default: m.AttendanceView})),
);
const AutonomousOpsView = lazy(() =>
  import('./components/AutonomousOpsView.tsx').then((m) => ({default: m.AutonomousOpsView})),
);
const BehaviorView = lazy(() =>
  import('./components/BehaviorView.tsx').then((m) => ({default: m.BehaviorView})),
);
const BranchesView = lazy(() =>
  import('./components/BranchesView.tsx').then((m) => ({default: m.BranchesView})),
);
const CertificatesWalletView = lazy(() =>
  import('./components/CertificatesWalletView.tsx').then((m) => ({
    default: m.CertificatesWalletView,
  })),
);
const CommsMeetingsView = lazy(() =>
  import('./components/CommsMeetingsView.tsx').then((m) => ({default: m.CommsMeetingsView})),
);
const CoursesView = lazy(() =>
  import('./components/CoursesView.tsx').then((m) => ({default: m.CoursesView})),
);
const FinanceView = lazy(() =>
  import('./components/FinanceView.tsx').then((m) => ({default: m.FinanceView})),
);
const GradesView = lazy(() =>
  import('./components/GradesView.tsx').then((m) => ({default: m.GradesView})),
);
const HrRecruitmentView = lazy(() =>
  import('./components/HrRecruitmentView.tsx').then((m) => ({default: m.HrRecruitmentView})),
);
const LibraryView = lazy(() =>
  import('./components/LibraryView.tsx').then((m) => ({default: m.LibraryView})),
);
const LocalizationCurrencyView = lazy(() =>
  import('./components/LocalizationCurrencyView.tsx').then((m) => ({
    default: m.LocalizationCurrencyView,
  })),
);
const OverviewView = lazy(() =>
  import('./components/OverviewView.tsx').then((m) => ({default: m.OverviewView})),
);
const PlatformOwnerView = lazy(() =>
  import('./components/PlatformOwnerView.tsx').then((m) => ({default: m.PlatformOwnerView})),
);
const PortalView = lazy(() =>
  import('./components/PortalView.tsx').then((m) => ({default: m.PortalView})),
);
const SchoolStoreView = lazy(() =>
  import('./components/SchoolStoreView.tsx').then((m) => ({default: m.SchoolStoreView})),
);
const SettingsView = lazy(() =>
  import('./components/SettingsView.tsx').then((m) => ({default: m.SettingsView})),
);
const SmartIdGateView = lazy(() =>
  import('./components/SmartIdGateView.tsx').then((m) => ({default: m.SmartIdGateView})),
);
const SmartRegistryView = lazy(() =>
  import('./components/SmartRegistryView.tsx').then((m) => ({default: m.SmartRegistryView})),
);
const StudentsView = lazy(() =>
  import('./components/StudentsView.tsx').then((m) => ({default: m.StudentsView})),
);
const StudioClassroomView = lazy(() =>
  import('./components/StudioClassroomView.tsx').then((m) => ({default: m.StudioClassroomView})),
);
const TeachersView = lazy(() =>
  import('./components/TeachersView.tsx').then((m) => ({default: m.TeachersView})),
);
const TransportView = lazy(() =>
  import('./components/TransportView.tsx').then((m) => ({default: m.TransportView})),
);
const UsersView = lazy(() =>
  import('./components/UsersView.tsx').then((m) => ({default: m.UsersView})),
);

let firebaseLibPromise: Promise<typeof import('./lib/firebase.ts')> | null = null;
function getFirebaseLib() {
  if (!firebaseLibPromise) {
    firebaseLibPromise = import('./lib/firebase.ts');
  }
  return firebaseLibPromise;
}
import type {
  AdminTask,
  Announcement,
  AttendanceStatus,
  AuthStatusResponse,
  BehaviorRecord,
  BlankAnswerPage,
  Branch,
  BusRoute,
  CompanySettings,
  Course,
  CurriculumLesson,
  DigitalCertificate,
  ExamGrade,
  Expense,
  JobApplication,
  Meeting,
  OnlineExam,
  ParentRequest,
  ProctorSessionStatus,
  SchoolDatabase,
  SmartMessage,
  StoreProduct,
  Student,
  StudioLesson,
  SystemUser,
  Teacher,
  UserRole,
  WalletTransaction,
} from './types.ts';

interface NavGroup {
  groupKey: string;
  groupLabel: string;
  items: Array<{
    key: ModuleKey;
    i18nKey: string;
    label: string;
    icon: typeof LayoutDashboard;
    roles: UserRole[];
  }>;
}

const ALL_ROLES: UserRole[] = [
  'super_admin',
  'branch_manager',
  'teacher',
  'accountant',
  'parent',
  'student',
];

const NAV_GROUPS: NavGroup[] = [
  {
    groupKey: 'group.command',
    groupLabel: 'القيادة والذكاء والمنصة',
    items: [
      {
        key: 'overview',
        i18nKey: 'nav.overview',
        label: 'لوحة التحكم',
        icon: LayoutDashboard,
        roles: ['super_admin', 'branch_manager', 'accountant', 'teacher'],
      },
      {
        key: 'platform_owner',
        i18nKey: 'nav.platform_owner',
        label: 'إدارة المنصة (SaaS)',
        icon: Globe2,
        roles: ['super_admin'],
      },
      {
        key: 'autonomous_ops',
        i18nKey: 'nav.autonomous_ops',
        label: 'الإدارة الذاتية والتنبؤ',
        icon: Cpu,
        roles: ['super_admin', 'branch_manager'],
      },
      {
        key: 'smart_registry',
        i18nKey: 'nav.smart_registry',
        label: 'السجل المركزي والترفيع',
        icon: Database,
        roles: ['super_admin', 'branch_manager', 'teacher', 'accountant'],
      },
      {
        key: 'branches',
        i18nKey: 'nav.branches',
        label: 'المدارس والفروع',
        icon: Building2,
        roles: ['super_admin', 'branch_manager'],
      },
      {
        key: 'portal',
        i18nKey: 'nav.portal',
        label: 'بوابة ولي الأمر والطالب',
        icon: UserCheck,
        roles: ALL_ROLES,
      },
      {
        key: 'ai_assistant',
        i18nKey: 'nav.ai_assistant',
        label: 'المدرس الذكي والتقييم',
        icon: Bot,
        roles: ALL_ROLES,
      },
    ],
  },
  {
    groupKey: 'group.learning',
    groupLabel: 'التعليم والتدريس التفاعلي',
    items: [
      {
        key: 'studio_classroom',
        i18nKey: 'nav.studio_classroom',
        label: 'استوديو المحتوى والفصول',
        icon: Video,
        roles: ['super_admin', 'branch_manager', 'teacher', 'student'],
      },
      {
        key: 'students',
        i18nKey: 'nav.students',
        label: 'الطلاب والتسجيل',
        icon: GraduationCap,
        roles: ['super_admin', 'branch_manager', 'teacher'],
      },
      {
        key: 'teachers',
        i18nKey: 'nav.teachers',
        label: 'المعلمون والكادر',
        icon: Users,
        roles: ['super_admin', 'branch_manager'],
      },
      {
        key: 'courses',
        i18nKey: 'nav.courses',
        label: 'المناهج والحصص',
        icon: BookOpen,
        roles: ['super_admin', 'branch_manager', 'teacher', 'student'],
      },
      {
        key: 'attendance',
        i18nKey: 'nav.attendance',
        label: 'الحضور اليومي',
        icon: CalendarCheck,
        roles: ['super_admin', 'branch_manager', 'teacher'],
      },
      {
        key: 'grades',
        i18nKey: 'nav.grades',
        label: 'الامتحانات والدرجات',
        icon: Award,
        roles: ['super_admin', 'branch_manager', 'teacher', 'student'],
      },
    ],
  },
  {
    groupKey: 'group.services',
    groupLabel: 'الخدمات الذكية والهوية',
    items: [
      {
        key: 'certificates_wallet',
        i18nKey: 'nav.certificates_wallet',
        label: 'الشهادات والمحفظة',
        icon: WalletCards,
        roles: ['super_admin', 'branch_manager', 'accountant', 'parent', 'student'],
      },
      {
        key: 'school_store',
        i18nKey: 'nav.school_store',
        label: 'المتجر المدرسي',
        icon: ShoppingBag,
        roles: ['super_admin', 'branch_manager', 'accountant', 'parent', 'student'],
      },
      {
        key: 'smart_id',
        i18nKey: 'nav.smart_id',
        label: 'بطاقات QR والبوابة',
        icon: QrCode,
        roles: ['super_admin', 'branch_manager', 'parent', 'student'],
      },
      {
        key: 'library',
        i18nKey: 'nav.library',
        label: 'المكتبة الرقمية',
        icon: BookMarked,
        roles: ['super_admin', 'branch_manager', 'teacher', 'student'],
      },
      {
        key: 'behavior',
        i18nKey: 'nav.behavior',
        label: 'السلوك ولوحة الشرف',
        icon: Sparkles,
        roles: ['super_admin', 'branch_manager', 'teacher', 'parent'],
      },
      {
        key: 'transport',
        i18nKey: 'nav.transport',
        label: 'النقل والحافلات',
        icon: Bus,
        roles: ['super_admin', 'branch_manager', 'parent'],
      },
      {
        key: 'comms',
        i18nKey: 'nav.comms',
        label: 'التواصل والاجتماعات',
        icon: MessageSquare,
        roles: ['super_admin', 'branch_manager', 'teacher', 'parent'],
      },
    ],
  },
  {
    groupKey: 'group.admin',
    groupLabel: 'الموارد البشرية والمالية والحماية',
    items: [
      {
        key: 'hr_recruitment',
        i18nKey: 'nav.hr_recruitment',
        label: 'التوظيف والموارد البشرية',
        icon: Briefcase,
        roles: ['super_admin', 'branch_manager'],
      },
      {
        key: 'finance',
        i18nKey: 'nav.finance',
        label: 'المالية والمصروفات',
        icon: Receipt,
        roles: ['super_admin', 'branch_manager', 'accountant'],
      },
      {
        key: 'announcements',
        i18nKey: 'nav.announcements',
        label: 'التعاميم الرسمية',
        icon: Megaphone,
        roles: ALL_ROLES,
      },
      {
        key: 'users',
        i18nKey: 'nav.users',
        label: 'الحماية الذكية والصلاحيات',
        icon: ShieldCheck,
        roles: ['super_admin'],
      },
      {
        key: 'localization',
        i18nKey: 'nav.localization',
        label: 'اللغات والعملات والسمات',
        icon: Languages,
        roles: ALL_ROLES,
      },
      {
        key: 'settings',
        i18nKey: 'nav.settings',
        label: 'الإعدادات والتدقيق',
        icon: Settings,
        roles: ['super_admin'],
      },
    ],
  },
];

const LEGACY_AUTH_SESSION_STORAGE_KEY = 'smart_school_auth_session_v1';
const UI_PREFS_STORAGE_KEY = 'smart_school_ui_prefs_v1';
const DB_CACHE_STORAGE_KEY = 'smart_school_db_cache_v1';

interface SavedUiPrefs {
  user: SystemUser;
  activeRole: UserRole;
  selectedBranchId: string;
  activeModule: ModuleKey;
}

function readSavedUiPrefs(): SavedUiPrefs | null {
  if (typeof window === 'undefined') return null;
  try {
    // Scrub any legacy token entry from localStorage if present
    window.localStorage.removeItem(LEGACY_AUTH_SESSION_STORAGE_KEY);
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedUiPrefs>;
    if (!parsed?.user?.id) return null;
    const role = parsed.activeRole ?? parsed.user.role;
    const branchId = parsed.selectedBranchId ?? parsed.user.branchId ?? 'all';
    setApiScopeContext(role, branchId);
    return {
      user: parsed.user,
      activeRole: role,
      selectedBranchId: branchId,
      activeModule: parsed.activeModule ?? 'overview',
    };
  } catch {
    return null;
  }
}

function writeSavedUiPrefs(prefs: SavedUiPrefs | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!prefs) {
      window.localStorage.removeItem(UI_PREFS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // ignore storage quota errors
  }
}

function readCachedSchoolDb(): SchoolDatabase | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DB_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SchoolDatabase;
    return parsed && Array.isArray(parsed.branches) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSchoolDb(db: SchoolDatabase | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!db) {
      window.localStorage.removeItem(DB_CACHE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DB_CACHE_STORAGE_KEY, JSON.stringify(db));
    }
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const {t, activeLanguage, currencyVersion} = usePreferences();
  void currencyVersion;
  const initialPrefs = useMemo(() => readSavedUiPrefs(), []);
  const [data, setData] = useState<SchoolDatabase | null>(() =>
    initialPrefs ? readCachedSchoolDb() : null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>(
    initialPrefs?.activeRole ?? 'super_admin',
  );
  const [activeModule, setActiveModule] = useState<ModuleKey>(
    initialPrefs?.activeModule ?? 'overview',
  );
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    initialPrefs?.selectedBranchId ?? 'all',
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [scannedQrEntry, setScannedQrEntry] = useState(false);
  const [authUser, setAuthUser] = useState<SystemUser | null>(initialPrefs?.user ?? null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse>({
    ownerInitialized: true,
    hasEnvOwner: false,
    firebaseAuthEnabled: true,
  });
  const [authMode, setAuthMode] = useState<'login' | 'bootstrap'>('login');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [bootstrapFullName, setBootstrapFullName] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginShowPassword, setLoginShowPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [googleLoginLoading, setGoogleLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [deviceLimitReached, setDeviceLimitReached] = useState(false);
  const [deviceLimitMethod, setDeviceLimitMethod] = useState<'password' | 'google'>('password');

  // Firebase Cloud Sync state
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudLastSync, setCloudLastSync] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const {deviceType, osLabel, isInstalled} = usePWAInstall();
  const quickSearchRef = useRef<HTMLInputElement | null>(null);
  const quickBoxRef = useRef<HTMLDivElement | null>(null);
  const lastPushedRevisionRef = useRef<number>(0);
  const currentRevisionRef = useRef<number>(0);
  const fbModuleRef = useRef<typeof import('./lib/firebase.ts') | null>(null);

  useEffect(() => {
    currentRevisionRef.current = Number(data?.revision ?? 0);
  }, [data?.revision]);

  // Preload Firebase module synchronously into ref so Google signInWithPopup runs inside the original click gesture
  useEffect(() => {
    void getFirebaseLib()
      .then((fb) => {
        fbModuleRef.current = fb;
      })
      .catch(() => {
        // ignore lazy preload failure offline
      });
  }, []);

  useEffect(() => {
    setApiUserId(authUser?.id);
  }, [authUser?.id]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthStatus(status);
      if (!status.ownerInitialized) {
        setAuthMode('bootstrap');
      } else {
        setAuthMode((prev) => (prev === 'bootstrap' ? 'login' : prev));
      }
    } catch {
      // ignore auth status check failure during boot
    }
  }, []);

  const verifyCookieSession = useCallback(async () => {
    try {
      const res = await api.getSession();
      setAuthUser(res.user);
      setActiveRole((prev) => (initialPrefs?.user?.id === res.user.id ? prev : res.user.role));
      setSelectedBranchId((prev) =>
        initialPrefs?.user?.id === res.user.id ? prev : res.user.branchId || 'all',
      );
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setApiAuthToken(null);
        setAuthUser(null);
        setData(null);
        writeSavedUiPrefs(null);
        writeCachedSchoolDb(null);
      }
      // On offline/network failure, keep cached UI preferences smoothly
    }
  }, [initialPrefs]);

  useEffect(() => {
    void refreshAuthStatus();
    void verifyCookieSession();
  }, [refreshAuthStatus, verifyCookieSession]);

  useEffect(() => {
    if (!authUser) return;
    writeSavedUiPrefs({
      user: authUser,
      activeRole,
      selectedBranchId,
      activeModule,
    });
  }, [authUser, activeRole, selectedBranchId, activeModule]);

  useEffect(() => {
    if (authUser && data) {
      writeCachedSchoolDb(data);
    }
  }, [authUser, data]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const installParam = params.get('install');
    const autoInstallParam = params.get('autoinstall');
    const portalParam = params.get('portal');
    const modParam = params.get('module') as ModuleKey | null;
    const branchParam = params.get('branch');
    if (modParam) {
      setActiveModule(modParam);
    }
    if (branchParam) {
      setSelectedBranchId(branchParam);
    }
    if (installParam === '1' || autoInstallParam === '1') {
      setScannedQrEntry(true);
      setQrModalOpen(true);
    }
    if (portalParam === 'admin') {
      setLoginModalOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!authUser || authUser.role !== 'super_admin') return;
    let unsubscribeAuth = () => {};
    let unsubscribeCloud = () => {};
    let active = true;
    void getFirebaseLib()
      .then((fb) => {
        if (!active) return;
        unsubscribeAuth = fb.subscribeFirebaseAuth((user) => {
          setCloudUser(user);
          unsubscribeCloud();
          if (user && user.emailVerified) {
            unsubscribeCloud = fb.subscribeWorkspaceCloudChanges(user, (remoteRev) => {
              if (
                remoteRev > currentRevisionRef.current &&
                remoteRev > lastPushedRevisionRef.current
              ) {
                void (async () => {
                  try {
                    const restored = await fb.pullDatabaseFromFirestore(user);
                    if (!restored) return;
                    lastPushedRevisionRef.current = remoteRev;
                    const synced = await api.restoreBackup(restored);
                    setData(synced);
                    lastPushedRevisionRef.current = Number(synced.revision ?? remoteRev);
                    setCloudLastSync(new Date().toLocaleTimeString('ar-EG'));
                  } catch {
                    // ignore background cloud pull failure
                  }
                })();
              }
            });
          }
        });
      })
      .catch(() => {
        // ignore firebase lazy init failure when offline
      });
    return () => {
      active = false;
      unsubscribeCloud();
      unsubscribeAuth();
    };
  }, [authUser]);

  const loadData = useCallback(async () => {
    if (!authUser) return;
    setLoading((prev) => prev || !readCachedSchoolDb());
    setError(null);
    try {
      setApiScopeContext(activeRole, selectedBranchId);
      const db = await api.getData();
      setData(db);
      writeCachedSchoolDb(db);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.';
      if (
        (err instanceof ApiError && (err.status === 401 || err.status === 403)) ||
        msg.includes('الوصول مرفوض') ||
        msg.includes('انتهت صلاحية الجلسة') ||
        msg.includes('الجلسة غير صالحة')
      ) {
        setApiAuthToken(null);
        setAuthUser(null);
        setData(null);
        writeSavedUiPrefs(null);
        writeCachedSchoolDb(null);
        setError(msg);
      } else if (!readCachedSchoolDb()) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [activeRole, selectedBranchId, authUser]);

  useEffect(() => {
    if (!authUser) return;
    setApiScopeContext(activeRole, selectedBranchId);
    void loadData();
  }, [activeRole, selectedBranchId, authUser, loadData]);

  // Resume & Reconnect Cross-Device Sync + Offline Outbox Auto-Flush when PWA returns or network comes back
  useEffect(() => {
    if (!authUser || typeof window === 'undefined') return;
    const flushAndReload = async () => {
      try {
        await syncOfflineQueue();
      } catch {
        // ignore offline flush failure
      }
      await verifyCookieSession();
      await loadData();
    };
    const syncOnResume = () => {
      if (document.visibilityState === 'visible') {
        void flushAndReload();
      }
    };
    const syncOnOnline = () => {
      void flushAndReload();
    };
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      void syncOfflineQueue().then((r) => {
        if (r.syncedCount > 0) void loadData();
      });
    }
    document.addEventListener('visibilitychange', syncOnResume);
    window.addEventListener('online', syncOnOnline);
    return () => {
      document.removeEventListener('visibilitychange', syncOnResume);
      window.removeEventListener('online', syncOnOnline);
    };
  }, [authUser, verifyCookieSession, loadData]);

  // Real-time Cross-Device Live Sync via Server-Sent Events (SSE)
  useEffect(() => {
    if (!authUser || typeof EventSource === 'undefined') return;
    const es = new EventSource(getSseEventsUrl(), {withCredentials: true});
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as {type?: string; revision?: number};
        if (msg.type === 'sync' || msg.type === 'db-sync') {
          void loadData();
        }
      } catch {
        // ignore heartbeat
      }
    };
    return () => {
      es.close();
    };
  }, [authUser, loadData]);

  // Auto-push committed mutations to Firebase Cloud Sync when connected
  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified || !data || !authUser || authUser.role !== 'super_admin') {
      return;
    }
    const rev = Number(data.revision ?? 0);
    if (!rev || rev <= lastPushedRevisionRef.current) return;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          setCloudSyncing(true);
          setCloudError(null);
          const fb = await getFirebaseLib();
          await fb.ensureCloudAdminProfile(cloudUser);
          await fb.pushDatabaseToFirestore(cloudUser, data);
          lastPushedRevisionRef.current = rev;
          setCloudLastSync(new Date().toLocaleTimeString('ar-EG'));
        } catch (err) {
          const fbMod = fbModuleRef.current;
          setCloudError(
            fbMod
              ? fbMod.formatCloudError(err)
              : err instanceof Error
                ? err.message
                : 'تعذر المزامنة السحابية التلقائية.',
          );
        } finally {
          setCloudSyncing(false);
        }
      })();
    }, 2500);
    return () => clearTimeout(timer);
  }, [cloudUser, data, authUser]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        quickSearchRef.current?.focus();
        setQuickSearchOpen(true);
      } else if (e.key === 'Escape') {
        setQuickSearchOpen(false);
        quickSearchRef.current?.blur();
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (quickBoxRef.current && !quickBoxRef.current.contains(e.target as Node)) {
        setQuickSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  // Role-Adaptive Navigation (#14)
  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.roles.includes(activeRole)),
      })).filter((g) => g.items.length > 0),
    [activeRole],
  );

  const visibleItems = useMemo(
    () => visibleGroups.flatMap((g) => g.items),
    [visibleGroups],
  );

  useEffect(() => {
    const allowed = visibleItems.some((item) => item.key === activeModule);
    if (!allowed && visibleItems.length > 0) {
      setActiveModule(visibleItems[0].key);
    }
  }, [activeModule, visibleItems]);

  const activeNav = visibleItems.find((item) => item.key === activeModule) ?? visibleItems[0];

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q || !data) return [];
    const allowedKeys = new Set(visibleItems.map((i) => i.key));
    const matches: Array<{id: string; title: string; subtitle: string; module: ModuleKey}> = [];

    for (const item of visibleItems) {
      if (item.label.toLowerCase().includes(q)) {
        matches.push({
          id: `mod-${item.key}`,
          title: item.label,
          subtitle: 'قسم بالنظام',
          module: item.key,
        });
      }
    }

    if (allowedKeys.has('students') || allowedKeys.has('smart_registry')) {
      for (const s of data.students) {
        if (
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          (s.nationalPlatformId ?? '').toLowerCase().includes(q) ||
          s.grade.toLowerCase().includes(q)
        ) {
          matches.push({
            id: s.id,
            title: s.fullName,
            subtitle: `طالب · ${s.nationalPlatformId ?? s.studentCode} · ${s.grade}`,
            module: allowedKeys.has('smart_registry') ? 'smart_registry' : 'students',
          });
        }
      }
    }

    if (allowedKeys.has('teachers')) {
      for (const t of data.teachers) {
        if (
          t.fullName.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          t.employeeCode.toLowerCase().includes(q)
        ) {
          matches.push({
            id: t.id,
            title: t.fullName,
            subtitle: `معلم · ${t.subject}`,
            module: 'teachers',
          });
        }
      }
    }

    if (allowedKeys.has('courses')) {
      for (const c of data.courses) {
        if (c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) {
          matches.push({
            id: c.id,
            title: c.title,
            subtitle: `مقرر · ${c.code} · ${c.grade}`,
            module: 'courses',
          });
        }
      }
    }

    if (allowedKeys.has('finance')) {
      for (const inv of data.invoices) {
        if (inv.title.toLowerCase().includes(q) || inv.invoiceNumber.toLowerCase().includes(q)) {
          matches.push({
            id: inv.id,
            title: `${inv.invoiceNumber} — ${inv.title}`,
            subtitle: `فاتورة · ${formatCurrency(inv.amount, data.settings?.currency)}`,
            module: 'finance',
          });
        }
      }
    }

    if (allowedKeys.has('certificates_wallet')) {
      for (const cert of data.certificates ?? []) {
        if (
          cert.title.toLowerCase().includes(q) ||
          cert.verificationCode.toLowerCase().includes(q) ||
          cert.certificateNumber.toLowerCase().includes(q)
        ) {
          matches.push({
            id: cert.id,
            title: cert.title,
            subtitle: `شهادة رقمية · ${cert.verificationCode}`,
            module: 'certificates_wallet',
          });
        }
      }
    }

    return matches.slice(0, 8);
  }, [quickQuery, data, visibleItems]);

  async function handleUpdateSettings(payload: Partial<CompanySettings>) {
    const updated = await api.updateSettings(payload);
    setData((prev) =>
      prev
        ? {
            ...prev,
            settings: updated,
            companyName: updated.companyName,
            academicYear: updated.academicYear,
          }
        : prev,
    );
  }

  async function handleRestoreBackup(payload: Partial<SchoolDatabase>) {
    const restored = await api.restoreBackup(payload);
    setData(restored);
  }

  async function handleCreateBranch(payload: Omit<Branch, 'id'>) {
    const created = await api.createBranch(payload);
    setData((prev) => (prev ? {...prev, branches: [...prev.branches, created]} : prev));
  }

  async function handleUpdateBranch(id: string, payload: Partial<Branch>) {
    const updated = await api.updateBranch(id, payload);
    setData((prev) =>
      prev ? {...prev, branches: prev.branches.map((b) => (b.id === id ? updated : b))} : prev,
    );
  }

  async function handleDeleteBranch(id: string) {
    await api.deleteBranch(id);
    if (selectedBranchId === id) {
      setSelectedBranchId('all');
    }
    await loadData();
  }

  async function handleOnboardSchool(payload: {
    name: string;
    city: string;
    country?: string;
    director: string;
    directorEmail?: string;
    phone?: string;
    subscriptionPlan?: 'starter' | 'pro' | 'enterprise' | 'unlimited';
  }) {
    const res = await api.onboardSchool(payload);
    await loadData();
    return res;
  }

  async function handleCreateStudent(payload: Omit<Student, 'id' | 'studentCode' | 'enrolledAt'>) {
    const created = await api.createStudent(payload);
    setData((prev) => (prev ? {...prev, students: [created, ...prev.students]} : prev));
  }

  async function handleUpdateStudent(id: string, payload: Partial<Student>) {
    const updated = await api.updateStudent(id, payload);
    setData((prev) =>
      prev
        ? {...prev, students: prev.students.map((s) => (s.id === id ? updated : s))}
        : prev,
    );
  }

  async function handleDeleteStudent(id: string) {
    await api.deleteStudent(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            students: prev.students.filter((s) => s.id !== id),
            attendance: prev.attendance.filter((a) => a.studentId !== id),
            grades: prev.grades.filter((g) => g.studentId !== id),
          }
        : prev,
    );
  }

  async function handleCreateTeacher(payload: Omit<Teacher, 'id' | 'employeeCode'>) {
    const created = await api.createTeacher(payload);
    setData((prev) => (prev ? {...prev, teachers: [created, ...prev.teachers]} : prev));
  }

  async function handleUpdateTeacher(id: string, payload: Partial<Teacher>) {
    const updated = await api.updateTeacher(id, payload);
    setData((prev) =>
      prev
        ? {...prev, teachers: prev.teachers.map((t) => (t.id === id ? updated : t))}
        : prev,
    );
  }

  async function handleLogStaffSession(
    id: string,
    payload: {
      sessionKey: string;
      kind: 'completed' | 'cancelled' | 'makeup' | 'late' | 'exam_proctoring';
      note?: string;
    },
  ) {
    const updated = await api.logStaffSession(id, payload);
    setData((prev) =>
      prev
        ? {...prev, teachers: prev.teachers.map((t) => (t.id === id ? updated : t))}
        : prev,
    );
  }

  async function handleApproveStaffPayroll(id: string) {
    const updated = await api.approveStaffPayroll(id);
    setData((prev) =>
      prev
        ? {...prev, teachers: prev.teachers.map((t) => (t.id === id ? updated : t))}
        : prev,
    );
  }

  async function handleDeleteTeacher(id: string) {
    await api.deleteTeacher(id);
    setData((prev) =>
      prev ? {...prev, teachers: prev.teachers.filter((t) => t.id !== id)} : prev,
    );
  }

  async function handleCreateCourse(payload: Omit<Course, 'id' | 'enrolledCount'>) {
    const created = await api.createCourse(payload);
    setData((prev) => (prev ? {...prev, courses: [created, ...prev.courses]} : prev));
  }

  async function handleUpdateCourse(id: string, payload: Partial<Course>) {
    const updated = await api.updateCourse(id, payload);
    setData((prev) =>
      prev ? {...prev, courses: prev.courses.map((c) => (c.id === id ? updated : c))} : prev,
    );
  }

  async function handleDeleteCourse(id: string) {
    await api.deleteCourse(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            courses: prev.courses.filter((c) => c.id !== id),
            grades: prev.grades.filter((g) => g.courseId !== id),
          }
        : prev,
    );
  }

  async function handleSaveAttendance(
    date: string,
    records: Array<{studentId: string; branchId: string; status: AttendanceStatus; note?: string}>,
  ) {
    const res = await api.saveAttendanceBatch(date, records);
    setData((prev) =>
      prev
        ? {
            ...prev,
            attendance: res.attendance,
            messages: res.messages ?? prev.messages,
          }
        : prev,
    );
  }

  async function handleCreateInvoice(payload: {
    studentId: string;
    title: string;
    amount: number;
    dueDate: string;
  }) {
    const created = await api.createInvoice(payload);
    setData((prev) => (prev ? {...prev, invoices: [created, ...prev.invoices]} : prev));
  }

  async function handlePayInvoice(id: string) {
    const updated = await api.payInvoice(id);
    setData((prev) =>
      prev
        ? {...prev, invoices: prev.invoices.map((i) => (i.id === id ? updated : i))}
        : prev,
    );
  }

  async function handleCreateExpense(payload: Omit<Expense, 'id'>) {
    const created = await api.createExpense(payload);
    setData((prev) => (prev ? {...prev, expenses: [created, ...(prev.expenses ?? [])]} : prev));
  }

  async function handleCreateGrade(payload: Omit<ExamGrade, 'id' | 'branchId'>) {
    await api.createGrade(payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleDeleteGrade(id: string) {
    await api.deleteGrade(id);
    setData((prev) =>
      prev ? {...prev, grades: prev.grades.filter((g) => g.id !== id)} : prev,
    );
  }

  async function handleCreateOnlineExam(payload: Omit<OnlineExam, 'id' | 'createdAt'>) {
    await api.createOnlineExam(payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleDeleteOnlineExam(id: string) {
    await api.deleteOnlineExam(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            onlineExams: prev.onlineExams.filter((e) => e.id !== id),
            examSessions: (prev.examSessions ?? []).filter((s) => s.examId !== id),
          }
        : prev,
    );
  }

  async function handleUpsertExamSession(
    examId: string,
    payload: {
      studentId: string;
      status?: ProctorSessionStatus;
      cameraActive?: boolean;
      consentGiven?: boolean;
      verificationNote?: string;
      eventText?: string;
      incrementWarning?: boolean;
    },
  ) {
    await api.upsertExamSession(examId, payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleSubmitExamAttempt(
    examId: string,
    payload: {
      studentId: string;
      answers: Record<string, string | number>;
      blankSheetPages?: BlankAnswerPage[];
    },
  ) {
    const res = await api.submitExamAttempt(examId, payload);
    const db = await api.getData();
    setData(db);
    return res;
  }

  async function handleReviewSubmissionGrade(
    submissionId: string,
    payload: {finalScore: number; remarks: string; reviewerName?: string},
  ) {
    await api.reviewSubmissionGrade(submissionId, payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleUnlockExamSubmission(
    submissionId: string,
    payload: {reason: string; actorName?: string},
  ) {
    await api.unlockExamSubmission(submissionId, payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleCreateGateLog(payload: {
    studentCodeOrId: string;
    direction: 'in' | 'out';
    pickupPerson: string;
  }) {
    const res = await api.createGateLog(payload);
    setData((prev) =>
      prev
        ? {
            ...prev,
            gateLogs: [res.log, ...(prev.gateLogs ?? [])],
            messages: res.messages,
          }
        : prev,
    );
    return res.log;
  }

  async function handleCreateLibraryBook(payload: {
    title: string;
    author: string;
    subject: string;
    stage: string;
    branchId: string;
    totalCopies: number;
  }) {
    const created = await api.createLibraryBook(payload);
    setData((prev) =>
      prev ? {...prev, libraryBooks: [created, ...(prev.libraryBooks ?? [])]} : prev,
    );
  }

  async function handleBorrowOrReturnBook(bookId: string, studentId?: string | null) {
    const updated = await api.borrowOrReturnBook(bookId, studentId);
    setData((prev) =>
      prev
        ? {
            ...prev,
            libraryBooks: prev.libraryBooks.map((b) => (b.id === bookId ? updated : b)),
          }
        : prev,
    );
  }

  async function handleCreateBehaviorRecord(
    payload: Omit<BehaviorRecord, 'id' | 'branchId' | 'date'>,
  ) {
    await api.createBehaviorRecord(payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleCreateBusRoute(payload: Omit<BusRoute, 'id' | 'status' | 'studentIds'>) {
    const created = await api.createBusRoute(payload);
    setData((prev) =>
      prev ? {...prev, busRoutes: [created, ...(prev.busRoutes ?? [])]} : prev,
    );
  }

  async function handleUpdateBusRoute(id: string, payload: Partial<BusRoute>) {
    const updated = await api.updateBusRoute(id, payload);
    setData((prev) =>
      prev ? {...prev, busRoutes: prev.busRoutes.map((b) => (b.id === id ? updated : b))} : prev,
    );
  }

  async function handleCreateMessage(payload: Omit<SmartMessage, 'id' | 'createdAt'>) {
    const created = await api.createMessage(payload);
    setData((prev) => (prev ? {...prev, messages: [created, ...(prev.messages ?? [])]} : prev));
  }

  async function handleCreateMeeting(payload: Omit<Meeting, 'id' | 'status'>) {
    const created = await api.createMeeting(payload);
    setData((prev) => (prev ? {...prev, meetings: [created, ...(prev.meetings ?? [])]} : prev));
  }

  async function handleUpdateMeeting(id: string, status: Meeting['status']) {
    const updated = await api.updateMeeting(id, status);
    setData((prev) =>
      prev ? {...prev, meetings: prev.meetings.map((m) => (m.id === id ? updated : m))} : prev,
    );
  }

  async function handleCreateAnnouncement(payload: Omit<Announcement, 'id' | 'createdAt'>) {
    const created = await api.createAnnouncement(payload);
    setData((prev) => (prev ? {...prev, announcements: [created, ...prev.announcements]} : prev));
  }

  async function handleMarkAnnouncementRead(id: string, reader: string) {
    const updated = await api.markAnnouncementRead(id, reader);
    setData((prev) =>
      prev
        ? {...prev, announcements: prev.announcements.map((a) => (a.id === id ? updated : a))}
        : prev,
    );
  }

  async function handleDeleteAnnouncement(id: string) {
    await api.deleteAnnouncement(id);
    setData((prev) =>
      prev ? {...prev, announcements: prev.announcements.filter((a) => a.id !== id)} : prev,
    );
  }

  async function handleCreateUser(
    payload: Omit<SystemUser, 'id' | 'status' | 'lastLogin' | 'email'> & {
      email?: string;
      password?: string;
    },
  ) {
    const created = await api.createUser(payload);
    setData((prev) => (prev ? {...prev, users: [created, ...prev.users]} : prev));
  }

  async function handleUpdateUser(
    id: string,
    payload: Partial<SystemUser> & {password?: string},
  ) {
    await api.updateUser(id, payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleDeleteUser(id: string) {
    await api.deleteUser(id);
    setData((prev) =>
      prev ? {...prev, users: prev.users.filter((u) => u.id !== id)} : prev,
    );
  }

  async function handleDeleteDefaultManagers(replacement?: {
    fullName: string;
    username?: string;
    email?: string;
    password: string;
    branchId?: string;
  }) {
    const res = await api.deleteDefaultManagers(replacement);
    const db = await api.getData();
    setData(db);
    return res;
  }

  async function handleAddPlatformOwner(payload: {
    fullName: string;
    username: string;
    password: string;
    email?: string;
  }) {
    const created = await api.addPlatformOwner(payload);
    const db = await api.getData();
    setData(db);
    return created;
  }

  async function handleTransferPlatformOwner(payload: {
    mode: 'replace' | 'edit';
    targetOwnerId?: string;
    removePreviousOwner?: boolean;
    fullName: string;
    username?: string;
    email?: string;
    password?: string;
  }) {
    const res = await api.transferPlatformOwner(payload);
    const db = await api.getData();
    setData(db);
    if (authUser && res.removedOwnerId && authUser.id === res.removedOwnerId) {
      setAuthUser(res.owner);
    } else if (authUser && authUser.id === res.owner.id) {
      setAuthUser(res.owner);
    }
    return res;
  }

  async function handleDeletePlatformOwner(id: string) {
    await api.deletePlatformOwner(id);
    const db = await api.getData();
    setData(db);
    if (authUser?.id === id) {
      handleLogout();
    }
  }

  async function submitPasswordLogin(replaceOldestDevice = false) {
    setLoginError('');
    setDeviceLimitReached(false);
    setLoginSubmitting(true);
    try {
      if (authMode === 'bootstrap') {
        const res = await api.bootstrapOwner({
          fullName: bootstrapFullName.trim() || loginIdentifier.trim(),
          username: loginIdentifier.trim(),
          password: loginPassword,
        });
        setApiAuthToken(res.token);
        setAuthUser(res.user);
        setActiveRole(res.user.role);
        setSelectedBranchId(res.user.branchId || 'all');
        setAuthStatus((prev) => ({...prev, ownerInitialized: true, hasEnvOwner: false}));
        setAuthMode('login');
        setLoginModalOpen(false);
        setBootstrapFullName('');
        setLoginIdentifier('');
        setLoginPassword('');
        return;
      }
      const res = await api.loginUser({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
        replaceOldestDevice,
      });
      setApiAuthToken(res.token);
      setAuthUser(res.user);
      setActiveRole(res.user.role);
      setSelectedBranchId(res.user.branchId || 'all');
      setLoginModalOpen(false);
      setLoginIdentifier('');
      setLoginPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول.';
      if (err instanceof ApiError && err.code === 'DEVICE_LIMIT_REACHED') {
        setDeviceLimitReached(true);
        setDeviceLimitMethod('password');
      }
      if (msg.includes('تم تفعيل حساب مالك المنصة مسبقاً')) {
        setAuthMode('login');
        void refreshAuthStatus();
      }
      setLoginError(msg);
    } finally {
      setLoginSubmitting(false);
    }
  }

  async function handleManagerLogin(e: React.FormEvent) {
    e.preventDefault();
    await submitPasswordLogin(false);
  }

  async function handleGoogleLogin(replaceOldestDevice = false) {
    setLoginError('');
    setDeviceLimitReached(false);
    setGoogleLoginLoading(true);
    try {
      const fb = fbModuleRef.current ?? (await getFirebaseLib());
      fbModuleRef.current = fb;
      const fbUser = await fb.signInCloudSyncGoogle();
      const idToken = await fbUser.getIdToken();
      const res = await api.loginWithFirebase({idToken, replaceOldestDevice});
      setApiAuthToken(res.token);
      setAuthUser(res.user);
      setActiveRole(res.user.role);
      setSelectedBranchId(res.user.branchId || 'all');
      setCloudUser(fbUser);
      setLoginModalOpen(false);
      setLoginIdentifier('');
      setLoginPassword('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.';
      if (err instanceof ApiError && err.code === 'DEVICE_LIMIT_REACHED') {
        setDeviceLimitReached(true);
        setDeviceLimitMethod('google');
      }
      setLoginError(msg);
    } finally {
      setGoogleLoginLoading(false);
    }
  }

  function handleLogout() {
    void api.logout().catch(() => {});
    setApiAuthToken(null);
    setAuthUser(null);
    setData(null);
    setActiveModule('overview');
    writeSavedUiPrefs(null);
    writeCachedSchoolDb(null);
  }

  async function handleLogoutAllDevices() {
    try {
      await api.logoutAllDevices();
    } catch {
      // ignore failure during sign out
    }
    setApiAuthToken(null);
    setAuthUser(null);
    setData(null);
    setActiveModule('overview');
    writeSavedUiPrefs(null);
    writeCachedSchoolDb(null);
  }

  async function handleRevokeUserSessions(userId: string) {
    await api.revokeUserSessions(userId);
    const db = await api.getData();
    setData(db);
    if (authUser?.id === userId) {
      handleLogout();
    }
  }

  async function handleConnectCloudSync() {
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const fb = fbModuleRef.current ?? (await getFirebaseLib());
      fbModuleRef.current = fb;
      const user = await fb.signInCloudSyncGoogle();
      await fb.ensureCloudAdminProfile(user);
      if (data) {
        const rev = await fb.pushDatabaseToFirestore(user, data);
        lastPushedRevisionRef.current = rev;
      }
      setCloudLastSync(new Date().toLocaleTimeString('ar-EG'));
    } catch (err) {
      const fbMod = fbModuleRef.current;
      setCloudError(
        fbMod
          ? fbMod.formatCloudError(err)
          : err instanceof Error
            ? err.message
            : 'تعذر ربط المزامنة السحابية.',
      );
    } finally {
      setCloudSyncing(false);
    }
  }

  async function handleConnectCloudSyncRedirect() {
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const fb = fbModuleRef.current ?? (await getFirebaseLib());
      fbModuleRef.current = fb;
      await fb.signInCloudSyncGoogleRedirect();
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'تعذر التوجيه لتسجيل دخول Google.');
      setCloudSyncing(false);
    }
  }

  async function handleDisconnectCloudSync() {
    setCloudError(null);
    const fb = await getFirebaseLib();
    await fb.signOutCloudSyncGoogle();
  }

  async function handlePushCloudSync() {
    if (!cloudUser || !data) return;
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const fb = await getFirebaseLib();
      await fb.ensureCloudAdminProfile(cloudUser);
      const rev = await fb.pushDatabaseToFirestore(cloudUser, data);
      lastPushedRevisionRef.current = rev;
      setCloudLastSync(new Date().toLocaleTimeString('ar-EG'));
    } catch (err) {
      const fbMod = fbModuleRef.current;
      setCloudError(
        fbMod
          ? fbMod.formatCloudError(err)
          : err instanceof Error
            ? err.message
            : 'تعذر حفظ البيانات في السحابة.',
      );
    } finally {
      setCloudSyncing(false);
    }
  }

  async function handlePullCloudSync() {
    if (!cloudUser) return;
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const fb = await getFirebaseLib();
      const restored = await fb.pullDatabaseFromFirestore(cloudUser);
      if (!restored) {
        setCloudError('لا توجد نسخة محفوظة في السحابة لهذا الحساب بعد.');
        return;
      }
      const nextDb = await api.restoreBackup(restored);
      setData(nextDb);
      lastPushedRevisionRef.current = Number(nextDb.revision ?? 0);
      setCloudLastSync(new Date().toLocaleTimeString('ar-EG'));
    } catch (err) {
      const fbMod = fbModuleRef.current;
      setCloudError(
        fbMod
          ? fbMod.formatCloudError(err)
          : err instanceof Error
            ? err.message
            : 'تعذر استعادة البيانات من السحابة.',
      );
    } finally {
      setCloudSyncing(false);
    }
  }

  async function handleResolveSecurityAlert(id: string) {
    const updated = await api.resolveSecurityAlert(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            securityAlerts: (prev.securityAlerts ?? []).map((a) => (a.id === id ? updated : a)),
          }
        : prev,
    );
  }

  async function handleRunIsolationTest() {
    const report = await api.runIsolationTest();
    setData((prev) => (prev ? {...prev, lastIsolationTest: report} : prev));
    return report;
  }

  // --- Next-Gen Handlers ---
  async function handleCreateCurriculumLesson(payload: Omit<CurriculumLesson, 'id' | 'createdAt'>) {
    const created = await api.createCurriculumLesson(payload);
    setData((prev) =>
      prev ? {...prev, curriculumLessons: [created, ...(prev.curriculumLessons ?? [])]} : prev,
    );
  }

  async function handleUpdateCurriculumLesson(id: string, payload: Partial<CurriculumLesson>) {
    const updated = await api.updateCurriculumLesson(id, payload);
    setData((prev) =>
      prev
        ? {
            ...prev,
            curriculumLessons: (prev.curriculumLessons ?? []).map((l) => (l.id === id ? updated : l)),
          }
        : prev,
    );
  }

  async function handleDeleteCurriculumLesson(id: string) {
    await api.deleteCurriculumLesson(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            curriculumLessons: (prev.curriculumLessons ?? []).filter((l) => l.id !== id),
          }
        : prev,
    );
  }

  async function handleApproveAdmission(id: string) {
    await api.approveAdmission(id);
    await loadData();
  }

  async function handleRejectAdmission(id: string) {
    const updated = await api.rejectAdmission(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            studentAdmissions: (prev.studentAdmissions ?? []).map((a) => (a.id === id ? updated : a)),
          }
        : prev,
    );
  }

  async function handleDeleteAdmission(id: string) {
    await api.deleteAdmission(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            studentAdmissions: (prev.studentAdmissions ?? []).filter((a) => a.id !== id),
          }
        : prev,
    );
  }

  async function handleCreateStudioLesson(payload: Omit<StudioLesson, 'id' | 'createdAt'>) {
    const created = await api.createStudioLesson(payload);
    setData((prev) =>
      prev ? {...prev, studioLessons: [created, ...(prev.studioLessons ?? [])]} : prev,
    );
  }

  async function handleCreatePoll(payload: {
    branchId: string;
    courseId: string;
    question: string;
    options: string[];
  }) {
    const created = await api.createPoll(payload);
    setData((prev) =>
      prev ? {...prev, classPolls: [created, ...(prev.classPolls ?? [])]} : prev,
    );
  }

  async function handleVotePoll(id: string, optionIndex: number) {
    const updated = await api.votePoll(id, optionIndex);
    setData((prev) =>
      prev
        ? {
            ...prev,
            classPolls: (prev.classPolls ?? []).map((p) => (p.id === id ? updated : p)),
          }
        : prev,
    );
  }

  async function handleCreateTask(payload: Omit<AdminTask, 'id' | 'status'>) {
    const created = await api.createTask(payload);
    setData((prev) =>
      prev ? {...prev, adminTasks: [created, ...(prev.adminTasks ?? [])]} : prev,
    );
  }

  async function handleUpdateTask(id: string, status: AdminTask['status']) {
    const updated = await api.updateTask(id, status);
    setData((prev) =>
      prev
        ? {
            ...prev,
            adminTasks: (prev.adminTasks ?? []).map((t) => (t.id === id ? updated : t)),
          }
        : prev,
    );
  }

  async function handleWalletTransaction(payload: {
    studentId: string;
    type: WalletTransaction['type'];
    amount: number;
    description: string;
  }) {
    await api.walletTransaction(payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleCreateCertificate(payload: {
    studentId: string;
    type: DigitalCertificate['type'];
    title: string;
    issuedBy: string;
  }) {
    const created = await api.createCertificate(payload);
    setData((prev) =>
      prev ? {...prev, certificates: [created, ...(prev.certificates ?? [])]} : prev,
    );
  }

  async function handleCreateParentRequest(payload: {
    studentId: string;
    type: ParentRequest['type'];
    title: string;
    details: string;
  }) {
    const created = await api.createParentRequest(payload);
    setData((prev) =>
      prev ? {...prev, parentRequests: [created, ...(prev.parentRequests ?? [])]} : prev,
    );
  }

  async function handleUpdateParentRequest(id: string, status: ParentRequest['status']) {
    const updated = await api.updateParentRequest(id, status);
    setData((prev) =>
      prev
        ? {
            ...prev,
            parentRequests: (prev.parentRequests ?? []).map((r) => (r.id === id ? updated : r)),
          }
        : prev,
    );
  }

  async function handleCreateJobApplication(
    payload: Omit<JobApplication, 'id' | 'interviewScore' | 'status' | 'appliedAt'>,
  ) {
    const created = await api.createJobApplication(payload);
    setData((prev) =>
      prev ? {...prev, jobApplications: [created, ...(prev.jobApplications ?? [])]} : prev,
    );
  }

  async function handleUpdateJobApplication(
    id: string,
    payload: {status?: JobApplication['status']; interviewScore?: number},
  ) {
    await api.updateJobApplication(id, payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleCreateStoreProduct(payload: Omit<StoreProduct, 'id' | 'sku'>) {
    const created = await api.createStoreProduct(payload);
    setData((prev) =>
      prev ? {...prev, storeProducts: [created, ...(prev.storeProducts ?? [])]} : prev,
    );
  }

  async function handleCreateStoreOrder(payload: {
    studentId: string;
    productId: string;
    quantity: number;
  }) {
    await api.createStoreOrder(payload);
    const db = await api.getData();
    setData(db);
  }

  async function handleDeliverStoreOrder(id: string) {
    const updated = await api.deliverStoreOrder(id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            storeOrders: (prev.storeOrders ?? []).map((o) => (o.id === id ? updated : o)),
          }
        : prev,
    );
  }

  const authModalElement = (
    <Modal
      open={loginModalOpen}
      title={
        authMode === 'bootstrap'
          ? 'تفعيل حساب مالك المنصة الأول (إعداد الاسم وكلمة المرور)'
          : 'تسجيل دخول مالك المنصة والإدارة والكادر'
      }
      onClose={() => setLoginModalOpen(false)}
    >
      <form onSubmit={handleManagerLogin} className="space-y-4 text-xs">
        {!authStatus.ownerInitialized && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5 text-blue-900">
            <span>
              {authMode === 'bootstrap'
                ? 'أنشئ الآن حساب مالك المنصة الرئيسي بالاسم وكلمة المرور الخاصة بك للعمل عبر كل الأجهزة.'
                : 'سجّل دخولك بحسابك المفعّل أو انشئ حساب المالك الأول.'}
            </span>
            <button
              type="button"
              onClick={() => {
                setLoginError('');
                setAuthMode((m) => (m === 'bootstrap' ? 'login' : 'bootstrap'));
              }}
              className="font-bold underline hover:text-blue-700"
            >
              {authMode === 'bootstrap' ? 'لدي حساب مسبق' : 'إنشاء مالك جديد'}
            </button>
          </div>
        )}

        {authStatus.hasEnvOwner && authMode === 'login' && (
          <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-blue-900">
            يمكنك تسجيل الدخول باسم الدخول وكلمة المرور المضبوطين في إعدادات الخادم (
            <code>PLATFORM_ADMIN_USERNAME</code> و <code>PLATFORM_ADMIN_PASSWORD</code>)، أو الدخول
            مباشرة عبر حساب Google المعتمد بالأسفل.
          </div>
        )}

        {loginError && (
          <div className="space-y-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-700">
            <p className="font-semibold">{loginError}</p>
            {deviceLimitReached && (
              <button
                type="button"
                disabled={loginSubmitting || googleLoginLoading}
                onClick={() =>
                  void (deviceLimitMethod === 'google'
                    ? handleGoogleLogin(true)
                    : submitPasswordLogin(true))
                }
                className="rounded-md bg-rose-700 px-3 py-1.5 font-bold text-white hover:bg-rose-800 disabled:opacity-50"
              >
                إغلاق أقدم جهاز والدخول من هذا الجهاز
              </button>
            )}
          </div>
        )}

        {authMode === 'bootstrap' && (
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              الاسم الكامل لمالك المنصة *
            </label>
            <input
              type="text"
              required
              value={bootstrapFullName}
              onChange={(e) => setBootstrapFullName(e.target.value)}
              placeholder="مثال: فلاح حسن — مالك المنصة"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            {authMode === 'bootstrap'
              ? 'اسم الدخول (Username) *'
              : 'اسم الدخول أو البريد الإلكتروني'}
          </label>
          <input
            type="text"
            dir="ltr"
            required
            value={loginIdentifier}
            onChange={(e) => setLoginIdentifier(e.target.value)}
            placeholder="username"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums text-left focus:border-blue-800 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block font-semibold text-slate-700">كلمة المرور *</label>
          <div className="relative">
            <input
              type={loginShowPassword ? 'text' : 'password'}
              required
              minLength={authMode === 'bootstrap' ? 6 : 4}
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="أدخل كلمة المرور"
              className="w-full rounded-md border border-slate-300 ps-3 pe-9 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setLoginShowPassword((v) => !v)}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              aria-label="إظهار أو إخفاء كلمة المرور"
            >
              {loginShowPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
          {authStatus.firebaseAuthEnabled !== false && authMode === 'login' ? (
            <button
              type="button"
              disabled={googleLoginLoading || loginSubmitting}
              onClick={() => void handleGoogleLogin(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-3.5 py-2 font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
            >
              <Globe2 className="h-3.5 w-3.5 text-teal-700" />
              <span>
                {googleLoginLoading
                  ? 'جاري التحقق عبر Google...'
                  : 'الدخول السريع بحساب Google'}
              </span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLoginModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={loginSubmitting || googleLoginLoading}
              className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {loginSubmitting
                ? 'جاري التحقق...'
                : authMode === 'bootstrap'
                  ? 'تفعيل المالك والدخول للمنصة'
                  : 'تسجيل الدخول'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );

  // Strict Portal Isolation: Unauthenticated visitors ONLY see the Public Customer & Student Portal
  if (!authUser) {
    return (
      <div
        data-device={deviceType}
        data-standalone={isInstalled ? 'true' : 'false'}
        className="min-h-screen w-full overflow-x-clip"
      >
        <PublicCustomerPortal
          ownerInitialized={authStatus.ownerInitialized}
          onOpenAdminLogin={() => {
            setLoginError('');
            void refreshAuthStatus();
            setAuthMode(authStatus.ownerInitialized ? 'login' : 'bootstrap');
            setLoginModalOpen(true);
          }}
          onOpenQrInstaller={() => {
            setScannedQrEntry(false);
            setQrModalOpen(true);
          }}
        />
        {authModalElement}
        <AppInstallQrModal
          open={qrModalOpen}
          onClose={() => setQrModalOpen(false)}
          branches={[]}
          companyName="SMART SCHOOL AI"
          scannedEntry={scannedQrEntry}
        />
        <OfflineIndicator />
      </div>
    );
  }

  const isLtr = activeLanguage.dir === 'ltr';

  return (
    <div
      data-device={deviceType}
      data-standalone={isInstalled ? 'true' : 'false'}
      className="flex min-h-screen w-full overflow-x-clip theme-canvas"
    >
      {/* Mobile / Tablet Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden print:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 ${
          isLtr ? 'left-0 border-r' : 'right-0 border-l'
        } z-50 flex w-72 lg:w-64 shrink-0 flex-col border-slate-800/80 theme-sidebar text-slate-200 transition-transform duration-150 lg:static lg:translate-x-0 print:hidden ${
          mobileMenuOpen ? 'translate-x-0' : isLtr ? '-translate-x-full' : 'translate-x-full'
        }`}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between border-b border-white/10 px-4 sm:px-5 safe-top">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-teal-400 text-white shadow-sm">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 17L12 5L19 17H5Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="font-display text-sm font-bold tracking-wide text-white truncate">
              SMART SCHOOL AI
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="إغلاق القائمة"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile / Tablet Device Controls inside Drawer */}
        <div className="space-y-2 border-b border-white/10 bg-[#09132e] p-3 lg:hidden">
          <div className="grid grid-cols-1 gap-2">
            <div className="rounded-md border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-bold text-teal-200">
              {USER_ROLE_LABEL[activeRole]} — {authUser.fullName}
            </div>

            <select
              aria-label="تصفية حسب الفرع بالجوال"
              value={selectedBranchId}
              disabled={activeRole !== 'super_admin'}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full rounded-md border border-white/15 bg-white/10 px-2.5 py-2 text-xs font-medium text-white focus:outline-none disabled:opacity-75"
            >
              {activeRole === 'super_admin' && (
                <option value="all" className="text-slate-900">
                  جميع المدارس
                </option>
              )}
              {data?.branches.map((branch) => (
                <option key={branch.id} value={branch.id} className="text-slate-900">
                  {branch.city} — {branch.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-between rounded-md border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200"
            >
              <span className="truncate">تسجيل الخروج ({authUser.fullName})</span>
              <LogOut className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          {visibleGroups.map((group) => (
            <div key={group.groupKey} className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold text-blue-300/60">
                {t(group.groupKey, group.groupLabel)}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'theme-accent-bg shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-blue-300/80'}`} />
                    <span className="truncate">{t(item.i18nKey, item.label)}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-2.5 border-t border-white/10 theme-sidebar-deep px-4 py-3.5 text-xs text-slate-400 safe-bottom">
          <PWAInstallSidebarButton
            onOpenQrModal={() => {
              setScannedQrEntry(false);
              setQrModalOpen(true);
              setMobileMenuOpen(false);
            }}
          />
          <div>
            <p className="font-semibold text-white truncate">
              {authUser ? authUser.fullName : (data?.companyName ?? 'مجموعة الآفاق التعليمية')}
            </p>
            <p className="mt-0.5 font-mono-nums text-[11px] text-teal-300/90 truncate">
              {USER_ROLE_LABEL[activeRole]} · {osLabel}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header (Device-Adaptive: clean on Mobile, Tablet, Desktop) */}
        <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-3 border-b border-slate-200/90 bg-white/95 px-2.5 backdrop-blur-sm sm:px-5 safe-top print:hidden">
          <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="فتح القائمة"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden 2xl:inline font-medium text-blue-800 whitespace-nowrap">
                {data?.companyName ?? 'الشركة التعليمية'}
              </span>
              <span className="hidden 2xl:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                {activeNav ? t(activeNav.i18nKey, activeNav.label) : t('nav.overview', 'لوحة التحكم')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Quick Search (Ctrl+K) */}
            <div ref={quickBoxRef} className="relative hidden xl:block">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={quickSearchRef}
                type="search"
                value={quickQuery}
                onFocus={() => setQuickSearchOpen(true)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickSearchOpen(true);
                }}
                placeholder={t('header.search', 'بحث فوري (Ctrl+K)...')}
                aria-label={t('header.search', 'بحث فوري في النظام')}
                className="w-40 2xl:w-56 rounded-md border border-slate-300 bg-slate-50/70 ps-8 pe-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              {quickSearchOpen && quickQuery.trim().length > 0 && (
                <div className="absolute start-0 end-0 top-full z-50 mt-1.5 rounded-lg border border-slate-200 bg-white shadow-lg overflow-hidden">
                  {quickResults.length === 0 ? (
                    <p className="px-3 py-3 text-center text-xs text-slate-500">
                      {t('common.no_results', 'لا توجد نتائج مطابقة')} &quot;{quickQuery}&quot;
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {quickResults.map((res) => (
                        <li key={res.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule(res.module);
                              setQuickQuery('');
                              setQuickSearchOpen(false);
                            }}
                            className="flex w-full flex-col items-start px-3 py-2 text-start hover:bg-blue-50/70"
                          >
                            <span className="text-xs font-semibold text-slate-900 truncate w-full">
                              {res.title}
                            </span>
                            <span className="text-[11px] text-slate-500 truncate w-full">
                              {res.subtitle}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="inline-flex xl:hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              aria-label={t('common.search', 'بحث')}
              title={t('common.search', 'بحث')}
            >
              <Search className="h-4 w-4" />
            </button>

            <PreferencesToolbar
              compact={true}
              onOpenLocalizationPage={() => setActiveModule('localization')}
              onSyncCurrencySetting={
                activeRole === 'super_admin'
                  ? (symbol) => void handleUpdateSettings({currency: symbol})
                  : undefined
              }
            />

            <div className="hidden md:flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-teal-900">
              <span className="max-w-[130px] truncate">
                {authUser.fullName} ({USER_ROLE_LABEL[activeRole]})
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="text-rose-700 hover:text-rose-900"
                title={t('header.logout', 'تسجيل الخروج')}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            <select
              aria-label="تصفية حسب الفرع"
              value={selectedBranchId}
              disabled={activeRole !== 'super_admin'}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="hidden sm:block max-w-[135px] lg:max-w-[175px] rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            >
              {activeRole === 'super_admin' && (
                <option value="all">{t('header.all_schools', 'جميع المدارس')}</option>
              )}
              {data?.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.city} — {branch.name}
                </option>
              ))}
            </select>

            <PWAInstallHeaderButton
              onOpenQrModal={() => {
                setScannedQrEntry(false);
                setQrModalOpen(true);
              }}
            />

            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex h-9 w-9 sm:h-auto sm:w-auto items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white sm:px-3 sm:py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800 whitespace-nowrap shrink-0"
              title={t('header.refresh', 'تحديث البيانات')}
              aria-label={t('header.refresh', 'تحديث البيانات')}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">{t('header.refresh', 'تحديث')}</span>
            </button>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 p-3 pb-24 sm:p-5 sm:pb-24 lg:p-6 lg:pb-6">
          <div className="mx-auto max-w-7xl">
            {error && (
              <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="rounded border border-red-300 bg-white px-3 py-1 font-semibold text-red-800 hover:bg-red-100"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
                    />
                  ))}
                </div>
                <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
              </div>
            ) : data ? (
              <Suspense
                fallback={
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white p-5"
                        />
                      ))}
                    </div>
                    <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
                  </div>
                }
              >
                {activeModule === 'overview' && (
                  <OverviewView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onNavigate={setActiveModule}
                  />
                )}
                {activeModule === 'platform_owner' && (
                  <PlatformOwnerView
                    data={data}
                    onCreateBranch={handleCreateBranch}
                    onUpdateBranch={handleUpdateBranch}
                    onDeleteBranch={handleDeleteBranch}
                    onOnboardSchool={handleOnboardSchool}
                    onAddPlatformOwner={handleAddPlatformOwner}
                    onTransferPlatformOwner={handleTransferPlatformOwner}
                    onDeletePlatformOwner={handleDeletePlatformOwner}
                    onOpenQrInstaller={() => {
                      setScannedQrEntry(false);
                      setQrModalOpen(true);
                    }}
                    cloudUserEmail={cloudUser?.email ?? null}
                    cloudSyncing={cloudSyncing}
                    cloudLastSync={cloudLastSync}
                    cloudError={cloudError}
                    onConnectCloudSync={handleConnectCloudSync}
                    onConnectCloudSyncRedirect={handleConnectCloudSyncRedirect}
                    onDisconnectCloudSync={handleDisconnectCloudSync}
                    onPushCloudSync={handlePushCloudSync}
                    onPullCloudSync={handlePullCloudSync}
                    onRefreshData={loadData}
                  />
                )}
                {activeModule === 'autonomous_ops' && (
                  <AutonomousOpsView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateTask={handleCreateTask}
                    onUpdateTask={handleUpdateTask}
                  />
                )}
                {activeModule === 'smart_registry' && (
                  <SmartRegistryView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    activeRole={activeRole}
                    onRefreshData={loadData}
                  />
                )}
                {activeModule === 'branches' && (
                  <BranchesView
                    data={data}
                    onCreateBranch={handleCreateBranch}
                    onUpdateBranch={handleUpdateBranch}
                    onDeleteBranch={handleDeleteBranch}
                    onSelectBranchFilter={(id) => {
                      setSelectedBranchId(id);
                      setActiveModule('overview');
                    }}
                  />
                )}
                {activeModule === 'students' && (
                  <StudentsView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateStudent={handleCreateStudent}
                    onUpdateStudent={handleUpdateStudent}
                    onDeleteStudent={handleDeleteStudent}
                    onApproveAdmission={handleApproveAdmission}
                    onRejectAdmission={handleRejectAdmission}
                    onDeleteAdmission={handleDeleteAdmission}
                  />
                )}
                {activeModule === 'teachers' && (
                  <TeachersView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateTeacher={handleCreateTeacher}
                    onUpdateTeacher={handleUpdateTeacher}
                    onLogStaffSession={handleLogStaffSession}
                    onApproveStaffPayroll={handleApproveStaffPayroll}
                    onDeleteTeacher={handleDeleteTeacher}
                  />
                )}
                {activeModule === 'courses' && (
                  <CoursesView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateCourse={handleCreateCourse}
                    onUpdateCourse={handleUpdateCourse}
                    onDeleteCourse={handleDeleteCourse}
                    onCreateCurriculumLesson={handleCreateCurriculumLesson}
                    onUpdateCurriculumLesson={handleUpdateCurriculumLesson}
                    onDeleteCurriculumLesson={handleDeleteCurriculumLesson}
                  />
                )}
                {activeModule === 'studio_classroom' && (
                  <StudioClassroomView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateStudioLesson={handleCreateStudioLesson}
                    onSaveGeneratedExam={handleCreateOnlineExam}
                    onCreatePoll={handleCreatePoll}
                    onVotePoll={handleVotePoll}
                  />
                )}
                {activeModule === 'attendance' && (
                  <AttendanceView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onSaveAttendance={handleSaveAttendance}
                  />
                )}
                {activeModule === 'grades' && (
                  <GradesView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateGrade={handleCreateGrade}
                    onDeleteGrade={handleDeleteGrade}
                    onCreateOnlineExam={handleCreateOnlineExam}
                    onDeleteOnlineExam={handleDeleteOnlineExam}
                    onUpsertExamSession={handleUpsertExamSession}
                    onSubmitExamAttempt={handleSubmitExamAttempt}
                    onReviewSubmissionGrade={handleReviewSubmissionGrade}
                    onUnlockExamSubmission={handleUnlockExamSubmission}
                  />
                )}
                {activeModule === 'certificates_wallet' && (
                  <CertificatesWalletView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onWalletTransaction={handleWalletTransaction}
                    onCreateCertificate={handleCreateCertificate}
                    onUpdateParentRequest={handleUpdateParentRequest}
                  />
                )}
                {activeModule === 'hr_recruitment' && (
                  <HrRecruitmentView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateJobApplication={handleCreateJobApplication}
                    onUpdateJobApplication={handleUpdateJobApplication}
                  />
                )}
                {activeModule === 'school_store' && (
                  <SchoolStoreView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateProduct={handleCreateStoreProduct}
                    onCreateOrder={handleCreateStoreOrder}
                    onDeliverOrder={handleDeliverStoreOrder}
                  />
                )}
                {activeModule === 'smart_id' && (
                  <SmartIdGateView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateGateLog={handleCreateGateLog}
                  />
                )}
                {activeModule === 'library' && (
                  <LibraryView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateBook={handleCreateLibraryBook}
                    onBorrowOrReturn={handleBorrowOrReturnBook}
                  />
                )}
                {activeModule === 'behavior' && (
                  <BehaviorView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateBehavior={handleCreateBehaviorRecord}
                  />
                )}
                {activeModule === 'transport' && (
                  <TransportView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateBus={handleCreateBusRoute}
                    onUpdateBus={handleUpdateBusRoute}
                  />
                )}
                {activeModule === 'comms' && (
                  <CommsMeetingsView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateMessage={handleCreateMessage}
                    onCreateMeeting={handleCreateMeeting}
                    onUpdateMeeting={handleUpdateMeeting}
                  />
                )}
                {activeModule === 'ai_assistant' && (
                  <AiAssistantView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    activeRole={activeRole}
                    onSaveGeneratedExam={handleCreateOnlineExam}
                    onCreateCurriculumLesson={handleCreateCurriculumLesson}
                    onRefreshData={loadData}
                  />
                )}
                {activeModule === 'finance' && (
                  <FinanceView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    onCreateInvoice={handleCreateInvoice}
                    onPayInvoice={handlePayInvoice}
                    onCreateExpense={handleCreateExpense}
                  />
                )}
                {activeModule === 'portal' && (
                  <PortalView
                    data={data}
                    onPayInvoice={handlePayInvoice}
                    onCreateParentRequest={handleCreateParentRequest}
                  />
                )}
                {activeModule === 'announcements' && (
                  <AnnouncementsView
                    data={data}
                    selectedBranchId={selectedBranchId}
                    activeRole={activeRole}
                    onCreateAnnouncement={handleCreateAnnouncement}
                    onMarkAnnouncementRead={handleMarkAnnouncementRead}
                    onDeleteAnnouncement={handleDeleteAnnouncement}
                  />
                )}
                {activeModule === 'users' && (
                  <UsersView
                    data={data}
                    onCreateUser={handleCreateUser}
                    onUpdateUser={handleUpdateUser}
                    onDeleteUser={handleDeleteUser}
                    onDeleteDefaultManagers={handleDeleteDefaultManagers}
                    onResolveSecurityAlert={handleResolveSecurityAlert}
                    onRunIsolationTest={handleRunIsolationTest}
                    onRevokeUserSessions={handleRevokeUserSessions}
                    onLogoutAllDevices={handleLogoutAllDevices}
                  />
                )}
                {activeModule === 'localization' && (
                  <LocalizationCurrencyView
                    defaultCurrencySymbol={data.settings?.currency}
                    canSyncSchoolCurrency={activeRole === 'super_admin'}
                    onSyncCurrencySetting={
                      activeRole === 'super_admin'
                        ? (symbol) => handleUpdateSettings({currency: symbol})
                        : undefined
                    }
                  />
                )}
                {activeModule === 'settings' && (
                  <SettingsView
                    data={data}
                    onUpdateSettings={handleUpdateSettings}
                    onRestoreBackup={handleRestoreBackup}
                    onOpenQrInstaller={() => {
                      setScannedQrEntry(false);
                      setQrModalOpen(true);
                    }}
                    onOpenLocalizationPage={() => setActiveModule('localization')}
                    cloudUserEmail={cloudUser?.email ?? null}
                    onRefreshData={loadData}
                  />
                )}
              </Suspense>
            ) : null}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 lg:hidden safe-bottom print:hidden"
      >
        <div className="grid grid-cols-5 items-center gap-0.5 px-1 py-1">
          {visibleItems
            .filter((item) =>
              (
                ['overview', 'students', 'portal', 'attendance', 'grades', 'ai_assistant', 'localization'] as ModuleKey[]
              ).includes(item.key),
            )
            .slice(0, 4)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveModule(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-semibold transition-colors ${
                    isActive
                      ? 'text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/50'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="max-w-full truncate px-0.5">
                    {t(item.i18nKey, item.label).split(' ')[0]}
                  </span>
                </button>
              );
            })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900"
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span className="truncate px-0.5">{t('common.menu', 'القائمة')}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Quick Search Modal */}
      <Modal
        open={mobileSearchOpen}
        title={t('common.search', 'بحث سريع')}
        onClose={() => setMobileSearchOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              autoFocus
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={t('header.search', 'ابحث عن قسم، طالب، معلم، أو فاتورة...')}
              className="w-full rounded-md border border-slate-300 bg-white ps-9 pe-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          {quickQuery.trim().length > 0 ? (
            quickResults.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {t('common.no_results', 'لا توجد نتائج مطابقة')}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto rounded-md border border-slate-200">
                {quickResults.map((res) => (
                  <li key={res.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModule(res.module);
                        setQuickQuery('');
                        setMobileSearchOpen(false);
                      }}
                      className="flex w-full flex-col items-start px-3 py-2.5 text-start hover:bg-blue-50/70"
                    >
                      <span className="text-xs font-semibold text-slate-900 truncate w-full">
                        {res.title}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate w-full">
                        {res.subtitle}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {visibleItems.slice(0, 6).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileSearchOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-start text-xs font-semibold text-slate-700 hover:bg-blue-50"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                    <span className="truncate">{t(item.i18nKey, item.label)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      <AppInstallQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        branches={data?.branches ?? []}
        companyName={data?.companyName ?? 'SMART SCHOOL AI'}
        scannedEntry={scannedQrEntry}
      />

      {authModalElement}

      <OfflineIndicator onSynced={() => void loadData()} />
    </div>
  );
}

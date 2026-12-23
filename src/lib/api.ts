import type {
  AcceptanceTestReport,
  AdminTask,
  AiConversationLog,
  Announcement,
  AnnouncementAudience,
  AnnouncementCategory,
  ApprovalDecision,
  ApprovalWorkflow,
  ArchiveCategory,
  ArchivedRecord,
  AttendanceRecord,
  AttendanceStatus,
  AuthStatusResponse,
  BehaviorRecord,
  BlankAnswerPage,
  Branch,
  BulkImportJob,
  BusRoute,
  ChangeRequest,
  ChangeRequestCategory,
  ClassPoll,
  CompanySettings,
  Course,
  CurriculumLesson,
  CurriculumMaterialType,
  DigitalCertificate,
  ExamAnswerMode,
  ExamCategoryType,
  ExamGrade,
  ExamQuestion,
  ExamRoomSession,
  ExamSubmission,
  Expense,
  GateLog,
  Invoice,
  IsolationTestReport,
  JobApplication,
  LibraryBook,
  Meeting,
  OnlineExam,
  ParentRequest,
  ProctorSessionStatus,
  PromotionActionType,
  PromotionBatch,
  PromotionBatchStatus,
  PromotionDecision,
  PromotionOutcome,
  PromotionScopeType,
  PublicPortalPayload,
  QuestionType,
  RegistryDocType,
  RegistryDocument,
  SchoolDatabase,
  SecurityAlert,
  SmartMessage,
  StaffCategory,
  StaffPayModel,
  StoreOrder,
  StoreProduct,
  Student,
  StudentAdmission,
  StudentTransferRequest,
  StudioLesson,
  StudioSlide,
  SubscriptionPlan,
  SystemUser,
  Teacher,
  UserRole,
  VirtualAgentRole,
  WalletTransaction,
} from '../types.ts';
import {
  applyOfflineMutationOptimistic,
  enqueueOfflineOp,
  flushOfflineOutbox,
  getDbCacheKey,
  loadIdbValue,
  saveIdbValue,
} from './offlineEngine.ts';

let scopeContext: {role: UserRole; branchId: string} = {
  role: 'super_admin',
  branchId: 'all',
};

let activeUserId = 'anon';
let authToken: string | null = null;

export interface GlobalCurrencyRuntime {
  symbol: string;
  code: string;
  rateFromBase: number;
  decimals: number;
}

let currencyRuntime: GlobalCurrencyRuntime = {
  symbol: 'ر.س',
  code: 'SAR',
  rateFromBase: 1,
  decimals: 0,
};
let currencyRuntimeInitialized = false;

export function setGlobalCurrencyRuntime(next: GlobalCurrencyRuntime) {
  currencyRuntime = next;
  currencyRuntimeInitialized = true;
}

export function getGlobalCurrencyRuntime(): GlobalCurrencyRuntime {
  return currencyRuntime;
}

export function setApiScopeContext(role: UserRole, branchId: string) {
  scopeContext = {role, branchId};
}

export function setApiUserId(userId: string | null | undefined) {
  activeUserId = userId ? String(userId) : 'anon';
}

export function setApiAuthToken(token: string | null) {
  authToken = token;
}

export function getApiAuthToken(): string | null {
  return authToken;
}

const DEVICE_ID_STORAGE_KEY = 'smart_school_device_id_v1';

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server-device';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev-${crypto.randomUUID()}`
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev-${Date.now().toString(36)}`;
  }
}

export function getDeviceLabel(): string {
  if (typeof window === 'undefined') return 'Unknown Device';
  const ua = window.navigator.userAgent;
  if (/iphone|ipod/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/android/i.test(ua)) return /mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/windows/i.test(ua)) return 'Windows PC';
  if (/macintosh|mac os/i.test(ua)) return 'Mac';
  if (/linux/i.test(ua)) return 'Linux PC';
  return 'Web Browser';
}

export function getSseEventsUrl(): string {
  return '/api/events';
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const DB_CACHE_LS_KEY = 'smart_school_db_cache_v1';
const PUBLIC_PORTAL_CACHE_KEY = 'smart_school_public_portal_cache_v1';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem-${crypto.randomUUID()}`;
  }
  return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isQueueableOfflineEndpoint(url: string): boolean {
  if (
    url.startsWith('/api/auth/') ||
    url.startsWith('/api/ai/') ||
    url === '/api/public/tutor-qa' ||
    url === '/api/public/student-lookup' ||
    url === '/api/backup/restore' ||
    url.startsWith('/api/dev-export/') ||
    url === '/api/security/isolation-test' ||
    url === '/api/registry/smart-extract' ||
    url === '/api/registry/acceptance-tests'
  ) {
    return false;
  }
  return url.startsWith('/api/');
}

function describeMutationLabel(method: string, url: string): string {
  if (url.startsWith('/api/students')) return method === 'DELETE' ? 'حذف طالب' : 'تحديث/إضافة طالب';
  if (url.startsWith('/api/teachers')) return 'تحديث/إضافة معلم';
  if (url.startsWith('/api/attendance')) return 'تسجيل الحضور اليومي';
  if (url.startsWith('/api/invoices')) return 'فاتورة / تحصيل مالي';
  if (url.startsWith('/api/expenses')) return 'تسجيل مصروف';
  if (url.startsWith('/api/grades') || url.startsWith('/api/exams')) return 'الامتحانات والدرجات';
  if (url.startsWith('/api/gate-logs')) return 'سجل البوابة والهوية';
  if (url.startsWith('/api/announcements')) return 'التعاميم الرسمية';
  if (url.startsWith('/api/settings')) return 'تحديث الإعدادات';
  if (url.startsWith('/api/public/admissions')) return 'طلب تسجيل طالب';
  return `${method} ${url.replace('/api/', '')}`;
}

function readFallbackLocalDb(): SchoolDatabase | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DB_CACHE_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SchoolDatabase;
    return parsed && Array.isArray(parsed.branches) ? parsed : null;
  } catch {
    return null;
  }
}

function writeFallbackLocalDb(db: SchoolDatabase) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DB_CACHE_LS_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

async function handleOfflineMutationFallback<T>(
  method: string,
  url: string,
  opKey: string,
  rawBody?: string,
): Promise<T> {
  let bodyObj: Record<string, unknown> | undefined;
  if (rawBody) {
    try {
      bodyObj = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      bodyObj = undefined;
    }
  }

  await enqueueOfflineOp({
    opKey,
    userId: activeUserId,
    role: scopeContext.role,
    branchScope: scopeContext.branchId,
    method,
    url,
    body: rawBody,
    label: describeMutationLabel(method, url),
  });

  if (url === '/api/public/admissions') {
    return {
      id: opKey,
      receiptNumber: `ADM-OFF-${opKey.slice(-4).toUpperCase()}`,
      status: 'pending',
      submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      branchName: 'محفوظ محلياً بدون إنترنت (سيُرفع تلقائياً عند عودة الشبكة)',
    } as T;
  }

  const cacheKey = getDbCacheKey(activeUserId, scopeContext.role, scopeContext.branchId);
  const currentDb = (await loadIdbValue<SchoolDatabase>(cacheKey)) ?? readFallbackLocalDb();
  if (currentDb) {
    const {db: nextDb, response} = applyOfflineMutationOptimistic(currentDb, method, url, bodyObj);
    await saveIdbValue(cacheKey, nextDb);
    writeFallbackLocalDb(nextDb);
    return response as T;
  }

  return {ok: true, id: opKey, ...(bodyObj ?? {})} as T;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD';
  const opKey = isMutation ? createIdempotencyKey() : '';
  const rawBody = typeof options?.body === 'string' ? options.body : undefined;

  const authHeader: Record<string, string> = authToken
    ? {Authorization: `Bearer ${authToken}`}
    : {};
  const idempotencyHeader: Record<string, string> = isMutation
    ? {'X-Idempotency-Key': opKey}
    : {};

  if (
    typeof navigator !== 'undefined' &&
    !navigator.onLine &&
    isMutation &&
    isQueueableOfflineEndpoint(url)
  ) {
    return handleOfflineMutationFallback<T>(method, url, opKey, rawBody);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartSchoolPWA',
        'X-Device-Id': getDeviceId(),
        'X-User-Role': scopeContext.role,
        'X-Branch-Scope': scopeContext.branchId,
        ...idempotencyHeader,
        ...authHeader,
        ...(options?.headers ?? {}),
      },
      ...options,
    });
  } catch (networkErr) {
    if (url === '/api/data') {
      const cacheKey = getDbCacheKey(activeUserId, scopeContext.role, scopeContext.branchId);
      const cached = (await loadIdbValue<SchoolDatabase>(cacheKey)) ?? readFallbackLocalDb();
      if (cached) return cached as T;
    }
    if (url === '/api/public/portal') {
      const cachedPortal = await loadIdbValue<PublicPortalPayload>(PUBLIC_PORTAL_CACHE_KEY);
      if (cachedPortal) return cachedPortal as T;
      try {
        const lsPortal = window.localStorage.getItem(PUBLIC_PORTAL_CACHE_KEY);
        if (lsPortal) return JSON.parse(lsPortal) as T;
      } catch {
        // ignore parse failure
      }
    }
    if (isMutation && isQueueableOfflineEndpoint(url)) {
      return handleOfflineMutationFallback<T>(method, url, opKey, rawBody);
    }
    throw networkErr;
  }

  if (!res.ok) {
    let message = 'حدث خطأ أثناء تنفيذ العملية.';
    let code: string | undefined;
    try {
      const data = (await res.json()) as {error?: string; code?: string};
      if (data?.error) message = data.error;
      if (data?.code) code = data.code;
    } catch {
      // ignore json parse failure
    }
    throw new ApiError(message, res.status, code);
  }

  const json = (await res.json()) as T;
  if (url === '/api/data' && json && typeof json === 'object') {
    const cacheKey = getDbCacheKey(activeUserId, scopeContext.role, scopeContext.branchId);
    void saveIdbValue(cacheKey, json as unknown as SchoolDatabase);
    writeFallbackLocalDb(json as unknown as SchoolDatabase);
  } else if (url === '/api/public/portal' && json && typeof json === 'object') {
    void saveIdbValue(PUBLIC_PORTAL_CACHE_KEY, json as unknown as PublicPortalPayload);
    try {
      window.localStorage.setItem(PUBLIC_PORTAL_CACHE_KEY, JSON.stringify(json));
    } catch {
      // ignore quota
    }
  }
  return json;
}

export async function syncOfflineQueue(): Promise<{
  syncedCount: number;
  remainingCount: number;
  lastError?: string;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {syncedCount: 0, remainingCount: 0, lastError: 'الشبكة غير متصلة حالياً'};
  }
  return flushOfflineOutbox(async (item) => {
    const authHeader: Record<string, string> = authToken
      ? {Authorization: `Bearer ${authToken}`}
      : {};
    const res = await fetch(item.url, {
      method: item.method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartSchoolPWA',
        'X-Device-Id': getDeviceId(),
        'X-User-Role': item.role,
        'X-Branch-Scope': item.branchScope,
        'X-Idempotency-Key': item.opKey,
        ...authHeader,
      },
      body: item.body,
    });
    if (res.ok) {
      return {ok: true, status: res.status};
    }
    let errText = `HTTP ${res.status}`;
    try {
      const d = (await res.json()) as {error?: string};
      if (d?.error) errText = d.error;
    } catch {
      // ignore
    }
    return {ok: false, status: res.status, error: errText};
  });
}

export const api = {
  getHealthCheck: () =>
    request<{ok: boolean; branches: number; revision: number; timestamp: string; uptimeSec?: number}>(
      '/api/health',
    ),
  downloadVscodeZip: async () => {
    const authHeader: Record<string, string> = authToken
      ? {Authorization: `Bearer ${authToken}`}
      : {};
    const res = await fetch('/api/dev-export/vscode-zip', {
      credentials: 'include',
      headers: {
        'X-Requested-With': 'SmartSchoolPWA',
        'X-Device-Id': getDeviceId(),
        ...authHeader,
      },
    });
    if (!res.ok) {
      let msg = 'تعذر تنزيل حزمة المشروع.';
      try {
        const j = (await res.json()) as {error?: string};
        if (j?.error) msg = j.error;
      } catch {
        // ignore
      }
      throw new ApiError(msg, res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `smart-school-vscode-${new Date().toISOString().slice(0, 10)}.zip`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
  getAuthStatus: () => request<AuthStatusResponse>('/api/auth/status'),
  getSession: () => request<{user: SystemUser; activeDevices?: number}>('/api/auth/session'),
  logout: () =>
    request<{ok: boolean}>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({deviceId: getDeviceId()}),
    }),
  logoutAllDevices: () =>
    request<{ok: boolean}>('/api/auth/logout-all', {
      method: 'POST',
    }),
  loginWithFirebase: (payload: {idToken: string; replaceOldestDevice?: boolean}) =>
    request<{token: string; user: SystemUser}>('/api/auth/firebase-login', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        deviceId: getDeviceId(),
        deviceLabel: getDeviceLabel(),
      }),
    }),
  bootstrapOwner: (payload: {
    fullName: string;
    username: string;
    password: string;
    email?: string;
  }) =>
    request<{token: string; user: SystemUser}>('/api/auth/bootstrap-owner', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        deviceId: getDeviceId(),
        deviceLabel: getDeviceLabel(),
      }),
    }),
  getPublicPortal: () => request<PublicPortalPayload>('/api/public/portal'),
  submitPublicAdmission: (payload: {
    fullName: string;
    branchId: string;
    grade: string;
    birthDate?: string;
    guardianName: string;
    guardianPhone: string;
    notes?: string;
  }) =>
    request<{
      id: string;
      receiptNumber: string;
      status: StudentAdmission['status'];
      submittedAt: string;
      branchName: string;
    }>('/api/public/admissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lookupPublicStudent: (payload: {studentCode: string; guardianPhone: string}) =>
    request<{
      student: {
        id: string;
        fullName: string;
        studentCode: string;
        grade: string;
        status: Student['status'];
        branchName: string;
        rewardPoints: number;
      };
      grades: ExamGrade[];
      attendance: AttendanceRecord[];
      certificates: DigitalCertificate[];
      courses: Array<{id: string; title: string; code: string; schedule: string; room: string}>;
      invoices: Array<{
        id: string;
        invoiceNumber: string;
        title: string;
        amount: number;
        dueDate: string;
        status: Invoice['status'];
      }>;
    }>('/api/public/student-lookup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  askPublicTutor: (payload: {
    lessonId: string;
    question: string;
    level?: 'simple' | 'standard' | 'advanced';
    language?: 'ar' | 'en';
    mode?: 'explain' | 'mindmap' | 'practice';
  }) =>
    request<{reply: string}>('/api/public/tutor-qa', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getData: () => request<SchoolDatabase>('/api/data'),
  updateSettings: (payload: Partial<CompanySettings>) =>
    request<CompanySettings>('/api/settings', {method: 'PATCH', body: JSON.stringify(payload)}),
  createBranch: (payload: Omit<Branch, 'id'>) =>
    request<Branch>('/api/branches', {method: 'POST', body: JSON.stringify(payload)}),
  updateBranch: (id: string, payload: Partial<Branch>) =>
    request<Branch>(`/api/branches/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  deleteBranch: (id: string) =>
    request<{ok: boolean; deletedId?: string}>(`/api/branches/${id}`, {method: 'DELETE'}),
  createStudent: (payload: Omit<Student, 'id' | 'studentCode' | 'enrolledAt'>) =>
    request<Student>('/api/students', {method: 'POST', body: JSON.stringify(payload)}),
  updateStudent: (id: string, payload: Partial<Student>) =>
    request<Student>(`/api/students/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  deleteStudent: (id: string) =>
    request<{ok: boolean}>(`/api/students/${id}`, {method: 'DELETE'}),
  createTeacher: (payload: Omit<Teacher, 'id' | 'employeeCode'>) =>
    request<Teacher>('/api/teachers', {method: 'POST', body: JSON.stringify(payload)}),
  updateTeacher: (id: string, payload: Partial<Teacher>) =>
    request<Teacher>(`/api/teachers/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  logStaffSession: (
    id: string,
    payload: {
      sessionKey: string;
      kind: 'completed' | 'cancelled' | 'makeup' | 'late' | 'exam_proctoring';
      note?: string;
    },
  ) =>
    request<Teacher>(`/api/teachers/${id}/log-session`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  approveStaffPayroll: (id: string) =>
    request<Teacher>(`/api/teachers/${id}/approve-payroll`, {method: 'PATCH'}),
  deleteTeacher: (id: string) =>
    request<{ok: boolean}>(`/api/teachers/${id}`, {method: 'DELETE'}),
  createCourse: (payload: Omit<Course, 'id' | 'enrolledCount'>) =>
    request<Course>('/api/courses', {method: 'POST', body: JSON.stringify(payload)}),
  updateCourse: (id: string, payload: Partial<Course>) =>
    request<Course>(`/api/courses/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  deleteCourse: (id: string) =>
    request<{ok: boolean}>(`/api/courses/${id}`, {method: 'DELETE'}),
  saveAttendanceBatch: (
    date: string,
    records: Array<{studentId: string; branchId: string; status: AttendanceStatus; note?: string}>,
  ) =>
    request<{attendance: SchoolDatabase['attendance']; messages?: SmartMessage[]}>(
      '/api/attendance/batch',
      {
        method: 'POST',
        body: JSON.stringify({date, records}),
      },
    ),
  createInvoice: (payload: {studentId: string; title: string; amount: number; dueDate: string}) =>
    request<Invoice>('/api/invoices', {method: 'POST', body: JSON.stringify(payload)}),
  payInvoice: (id: string) =>
    request<Invoice>(`/api/invoices/${id}/pay`, {method: 'PATCH'}),
  createExpense: (payload: Omit<Expense, 'id'>) =>
    request<Expense>('/api/expenses', {method: 'POST', body: JSON.stringify(payload)}),
  createGrade: (payload: Omit<ExamGrade, 'id' | 'branchId'>) =>
    request<ExamGrade>('/api/grades', {method: 'POST', body: JSON.stringify(payload)}),
  deleteGrade: (id: string) =>
    request<{ok: boolean}>(`/api/grades/${id}`, {method: 'DELETE'}),
  createOnlineExam: (payload: Omit<OnlineExam, 'id' | 'createdAt'>) =>
    request<OnlineExam>('/api/online-exams', {method: 'POST', body: JSON.stringify(payload)}),
  deleteOnlineExam: (id: string) =>
    request<{ok: boolean}>(`/api/online-exams/${id}`, {method: 'DELETE'}),
  upsertExamSession: (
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
  ) =>
    request<ExamRoomSession>(`/api/exams/${examId}/session`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitExamAttempt: (
    examId: string,
    payload: {
      studentId: string;
      answers: Record<string, string | number>;
      blankSheetPages?: BlankAnswerPage[];
    },
  ) =>
    request<{submission: ExamSubmission; gradeEntry: ExamGrade | null}>(`/api/exams/${examId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reviewSubmissionGrade: (
    submissionId: string,
    payload: {finalScore: number; remarks: string; reviewerName?: string},
  ) =>
    request<{submission: ExamSubmission; gradeEntry: ExamGrade}>(
      `/api/exams/submissions/${submissionId}/review-grade`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),
  unlockExamSubmission: (submissionId: string, payload: {reason: string; actorName?: string}) =>
    request<ExamSubmission>(`/api/exams/submissions/${submissionId}/unlock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createGateLog: (payload: {studentCodeOrId: string; direction: 'in' | 'out'; pickupPerson: string}) =>
    request<{log: GateLog; messages: SmartMessage[]}>('/api/gate-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createLibraryBook: (payload: {
    title: string;
    author: string;
    subject: string;
    stage: string;
    branchId: string;
    totalCopies: number;
  }) => request<LibraryBook>('/api/library', {method: 'POST', body: JSON.stringify(payload)}),
  borrowOrReturnBook: (id: string, studentId?: string | null) =>
    request<LibraryBook>(`/api/library/${id}/borrow`, {
      method: 'PATCH',
      body: JSON.stringify({studentId}),
    }),
  createBehaviorRecord: (payload: Omit<BehaviorRecord, 'id' | 'branchId' | 'date'>) =>
    request<BehaviorRecord>('/api/behavior', {method: 'POST', body: JSON.stringify(payload)}),
  createBusRoute: (payload: Omit<BusRoute, 'id' | 'status' | 'studentIds'>) =>
    request<BusRoute>('/api/buses', {method: 'POST', body: JSON.stringify(payload)}),
  updateBusRoute: (id: string, payload: Partial<BusRoute>) =>
    request<BusRoute>(`/api/buses/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  createMessage: (payload: Omit<SmartMessage, 'id' | 'createdAt'>) =>
    request<SmartMessage>('/api/messages', {method: 'POST', body: JSON.stringify(payload)}),
  createMeeting: (payload: Omit<Meeting, 'id' | 'status'>) =>
    request<Meeting>('/api/meetings', {method: 'POST', body: JSON.stringify(payload)}),
  updateMeeting: (id: string, status: Meeting['status']) =>
    request<Meeting>(`/api/meetings/${id}`, {method: 'PATCH', body: JSON.stringify({status})}),
  createAnnouncement: (payload: Omit<Announcement, 'id' | 'createdAt'>) =>
    request<Announcement>('/api/announcements', {method: 'POST', body: JSON.stringify(payload)}),
  markAnnouncementRead: (id: string, reader: string) =>
    request<Announcement>(`/api/announcements/${id}/read`, {
      method: 'PATCH',
      body: JSON.stringify({reader}),
    }),
  deleteAnnouncement: (id: string) =>
    request<{ok: boolean}>(`/api/announcements/${id}`, {method: 'DELETE'}),
  createUser: (
    payload: Omit<SystemUser, 'id' | 'status' | 'lastLogin' | 'email'> & {
      email?: string;
      password?: string;
    },
  ) => request<SystemUser>('/api/users', {method: 'POST', body: JSON.stringify(payload)}),
  updateUser: (id: string, payload: Partial<SystemUser> & {password?: string}) =>
    request<SystemUser>(`/api/users/${id}`, {method: 'PATCH', body: JSON.stringify(payload)}),
  deleteUser: (id: string) =>
    request<{ok: boolean}>(`/api/users/${id}`, {method: 'DELETE'}),
  deleteDefaultManagers: (replacement?: {
    fullName: string;
    username?: string;
    email?: string;
    password: string;
    branchId?: string;
  }) =>
    request<{deletedIds: string[]; createdManager?: SystemUser; remainingCount: number}>(
      '/api/users/defaults/managers',
      {
        method: 'DELETE',
        body: JSON.stringify(replacement ? {replacement} : {}),
      },
    ),
  revokeUserSessions: (id: string) =>
    request<{ok: boolean}>(`/api/users/${id}/revoke-sessions`, {method: 'POST'}),
  loginUser: (payload: {identifier: string; password: string; replaceOldestDevice?: boolean}) =>
    request<{token: string; user: SystemUser}>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        deviceId: getDeviceId(),
        deviceLabel: getDeviceLabel(),
      }),
    }),
  addPlatformOwner: (payload: {
    fullName: string;
    username: string;
    password: string;
    email?: string;
  }) =>
    request<SystemUser>('/api/platform-owners', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  transferPlatformOwner: (payload: {
    mode: 'replace' | 'edit';
    targetOwnerId?: string;
    removePreviousOwner?: boolean;
    fullName: string;
    username?: string;
    email?: string;
    password?: string;
  }) =>
    request<{owner: SystemUser; removedOwnerId?: string}>('/api/platform-owners/transfer', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePlatformOwner: (id: string) =>
    request<{ok: boolean; deletedId: string}>(`/api/platform-owners/${id}`, {
      method: 'DELETE',
    }),

  // Next-Gen Modules APIs
  createCurriculumLesson: (payload: Omit<CurriculumLesson, 'id' | 'createdAt'>) =>
    request<CurriculumLesson>('/api/curriculum', {method: 'POST', body: JSON.stringify(payload)}),
  updateCurriculumLesson: (id: string, payload: Partial<CurriculumLesson>) =>
    request<CurriculumLesson>(`/api/curriculum/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCurriculumLesson: (id: string) =>
    request<{ok: boolean; deletedId?: string}>(`/api/curriculum/${id}`, {method: 'DELETE'}),
  approveAdmission: (id: string) =>
    request<{admission: StudentAdmission; student: Student}>(`/api/admissions/${id}/approve`, {
      method: 'POST',
    }),
  rejectAdmission: (id: string) =>
    request<StudentAdmission>(`/api/admissions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({status: 'rejected'}),
    }),
  deleteAdmission: (id: string) =>
    request<{ok: boolean}>(`/api/admissions/${id}`, {method: 'DELETE'}),
  createStudioLesson: (payload: Omit<StudioLesson, 'id' | 'createdAt'>) =>
    request<StudioLesson>('/api/studio-lessons', {method: 'POST', body: JSON.stringify(payload)}),
  deleteStudioLesson: (id: string) =>
    request<{ok: boolean}>(`/api/studio-lessons/${id}`, {method: 'DELETE'}),
  createPoll: (payload: {branchId: string; courseId: string; question: string; options: string[]}) =>
    request<ClassPoll>('/api/polls', {method: 'POST', body: JSON.stringify(payload)}),
  votePoll: (id: string, optionIndex: number) =>
    request<ClassPoll>(`/api/polls/${id}/vote`, {
      method: 'PATCH',
      body: JSON.stringify({optionIndex}),
    }),
  createTask: (payload: Omit<AdminTask, 'id' | 'status'>) =>
    request<AdminTask>('/api/tasks', {method: 'POST', body: JSON.stringify(payload)}),
  updateTask: (id: string, status: AdminTask['status']) =>
    request<AdminTask>(`/api/tasks/${id}`, {method: 'PATCH', body: JSON.stringify({status})}),
  walletTransaction: (payload: {
    studentId: string;
    type: WalletTransaction['type'];
    amount: number;
    description: string;
  }) =>
    request<{tx: WalletTransaction; walletBalance: number}>('/api/wallet', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createCertificate: (payload: {
    studentId: string;
    type: DigitalCertificate['type'];
    title: string;
    issuedBy: string;
  }) =>
    request<DigitalCertificate>('/api/certificates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createParentRequest: (payload: {
    studentId: string;
    type: ParentRequest['type'];
    title: string;
    details: string;
  }) =>
    request<ParentRequest>('/api/parent-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateParentRequest: (id: string, status: ParentRequest['status']) =>
    request<ParentRequest>(`/api/parent-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({status}),
    }),
  createJobApplication: (
    payload: Omit<JobApplication, 'id' | 'interviewScore' | 'status' | 'appliedAt'>,
  ) =>
    request<JobApplication>('/api/jobs', {method: 'POST', body: JSON.stringify(payload)}),
  updateJobApplication: (
    id: string,
    payload: {status?: JobApplication['status']; interviewScore?: number},
  ) =>
    request<JobApplication>(`/api/jobs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createStoreProduct: (payload: Omit<StoreProduct, 'id' | 'sku'>) =>
    request<StoreProduct>('/api/store/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createStoreOrder: (payload: {studentId: string; productId: string; quantity: number}) =>
    request<StoreOrder>('/api/store/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deliverStoreOrder: (id: string) =>
    request<StoreOrder>(`/api/store/orders/${id}/deliver`, {method: 'PATCH'}),
  resolveSecurityAlert: (id: string) =>
    request<SecurityAlert>(`/api/security/alerts/${id}/resolve`, {method: 'PATCH'}),
  runIsolationTest: () => request<IsolationTestReport>('/api/security/isolation-test', {method: 'POST'}),
  restoreBackup: (payload: Partial<SchoolDatabase>) =>
    request<SchoolDatabase>('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // AI Endpoints
  aiAsk: (payload: {
    role: UserRole;
    branchId: string;
    question: string;
    studentId?: string;
    agentRole?: VirtualAgentRole;
  }) =>
    request<{answer: string; conversationLog?: AiConversationLog}>('/api/ai/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiEscalate: (payload: {
    branchId: string;
    agentRole: VirtualAgentRole;
    userRole: UserRole;
    question: string;
    senderName?: string;
    conversationId?: string;
  }) =>
    request<{ok: boolean; message: SmartMessage; task: AdminTask}>('/api/ai/escalate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiAnalyzeStudent: (studentId: string) =>
    request<{analysis: string}>('/api/ai/analyze-student', {
      method: 'POST',
      body: JSON.stringify({studentId}),
    }),
  aiGenerateQuestions: (payload: {
    topic: string;
    grade: string;
    count: number;
    difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';
    sourceText?: string;
    questionTypes?: string[];
  }) =>
    request<{questions: ExamQuestion[]}>('/api/ai/generate-questions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiSummarizeReport: (branchId: string) =>
    request<{summary: string}>('/api/ai/summarize', {
      method: 'POST',
      body: JSON.stringify({branchId}),
    }),
  aiTutor: (payload: {
    lessonId: string;
    studentId?: string;
    question: string;
    level: 'simple' | 'standard' | 'advanced';
    language: 'ar' | 'en';
    mode: 'explain' | 'mindmap' | 'practice';
  }) =>
    request<{reply: string}>('/api/ai/tutor', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  aiStudioTransform: (payload: {title: string; sourceText: string}) =>
    request<{
      slides: StudioSlide[];
      audioSummaryScript: string;
      questions: ExamQuestion[];
    }>('/api/ai/studio-transform', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Smart Promotion, Central Registry, Tamper-Proof Approvals & Transfers
  previewPromotionBatch: (payload: {
    branchId: string;
    sourceYear: string;
    targetYear: string;
    scope: PromotionScopeType;
    gradeFilter?: string;
    sectionFilter?: string;
    studentId?: string;
  }) =>
    request<{batch: PromotionBatch; decisions: PromotionDecision[]}>('/api/promotions/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePromotionDecision: (
    batchId: string,
    payload: {
      decisionId: string;
      action?: PromotionActionType;
      nextGrade?: string;
      reason?: string;
      markSecondRoundPassed?: boolean;
    },
  ) =>
    request<{decision: PromotionDecision; batch?: PromotionBatch}>(
      `/api/promotions/batches/${batchId}/decision`,
      {method: 'PATCH', body: JSON.stringify(payload)},
    ),
  approvePromotionBatch: (batchId: string, approverName?: string) =>
    request<{batch: PromotionBatch; decisions: PromotionDecision[]}>(
      `/api/promotions/batches/${batchId}/approve`,
      {method: 'POST', body: JSON.stringify({approverName})},
    ),
  rollbackPromotionBatch: (batchId: string) =>
    request<PromotionBatch>(`/api/promotions/batches/${batchId}/rollback`, {method: 'POST'}),
  uploadRegistryDocument: (payload: {
    ownerType: 'student' | 'teacher' | 'branch';
    ownerId: string;
    title: string;
    docType: RegistryDocType;
    fileName?: string;
    mimeType?: string;
    dataUrl?: string;
    uploadedBy?: string;
  }) =>
    request<RegistryDocument>('/api/registry/documents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createChangeRequest: (payload: {
    branchId: string;
    entityType: ChangeRequest['entityType'];
    entityId: string;
    entityLabel: string;
    category: ChangeRequestCategory;
    requestedBy?: string;
    reason: string;
    oldValues: Record<string, unknown>;
    newValues: Record<string, unknown>;
    source?: 'manual' | 'ai_suggested';
  }) =>
    request<ChangeRequest>('/api/registry/change-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideChangeRequest: (
    id: string,
    payload: {decision: 'approved' | 'rejected'; comment?: string; decidedBy?: string},
  ) =>
    request<{request: ChangeRequest; decision: ApprovalDecision}>(
      `/api/registry/change-requests/${id}/decide`,
      {method: 'PATCH', body: JSON.stringify(payload)},
    ),
  updateApprovalWorkflow: (
    id: string,
    payload: {allowedRoles?: UserRole[]; delegatedOfficerTitle?: string},
  ) =>
    request<ApprovalWorkflow>(`/api/registry/workflows/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  archiveRecord: (payload: {
    entityType: 'student' | 'teacher';
    entityId: string;
    archiveCategory: ArchiveCategory;
    reason: string;
    archivedBy?: string;
  }) =>
    request<ArchivedRecord>('/api/registry/archive', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  restoreArchivedRecord: (id: string, reason?: string) =>
    request<ArchivedRecord>(`/api/registry/archive/${id}/restore`, {
      method: 'POST',
      body: JSON.stringify({reason}),
    }),
  createTransferRequest: (payload: {
    studentIdOrNationalId: string;
    toBranchId: string;
    targetGrade?: string;
    reason: string;
    requestedBy?: string;
  }) =>
    request<StudentTransferRequest>('/api/registry/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideTransferRequest: (
    id: string,
    payload: {decision: 'approved' | 'rejected'; actorName?: string},
  ) =>
    request<StudentTransferRequest>(`/api/registry/transfers/${id}/decide`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  smartExtractRegistry: (payload: {
    branchId: string;
    sourceType: BulkImportJob['sourceType'];
    entityType: BulkImportJob['entityType'];
    fileName?: string;
    rawText?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) =>
    request<{job: BulkImportJob; summary: string}>('/api/registry/smart-extract', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  commitBulkImportJob: (id: string) =>
    request<{job: BulkImportJob; insertedCount: number}>(
      `/api/registry/bulk-import/${id}/commit`,
      {method: 'POST'},
    ),
  runAcceptanceTests: () =>
    request<AcceptanceTestReport>('/api/registry/acceptance-tests', {method: 'POST'}),
  onboardSchool: (payload: {
    name: string;
    city: string;
    country?: string;
    director: string;
    directorEmail?: string;
    phone?: string;
    subscriptionPlan?: SubscriptionPlan;
  }) =>
    request<{branch: Branch; adminUser: SystemUser; directQrPath: string}>(
      '/api/public/onboard-school',
      {method: 'POST', body: JSON.stringify(payload)},
    ),
};

export function formatCurrency(amount: number, explicitCurrency?: string): string {
  const numeric = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const activeRuntime = currencyRuntimeInitialized ? currencyRuntime : null;
  const rate = activeRuntime && activeRuntime.rateFromBase > 0 ? activeRuntime.rateFromBase : 1;
  const decimals = activeRuntime ? activeRuntime.decimals : 0;
  const symbol = activeRuntime?.symbol || explicitCurrency || 'ر.س';
  const converted = numeric * rate;
  return `${converted.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${symbol}`;
}

export function getGradeRating(score: number, maxScore: number): {label: string; tone: string} {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 90) return {label: 'ممتاز', tone: 'text-teal-700'};
  if (pct >= 80) return {label: 'جيد جداً', tone: 'text-blue-700'};
  if (pct >= 70) return {label: 'جيد', tone: 'text-slate-700'};
  if (pct >= 60) return {label: 'مقبول', tone: 'text-amber-700'};
  return {label: 'يحتاج دعم', tone: 'text-rose-700'};
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const STUDENT_STATUS_LABEL: Record<Student['status'], string> = {
  active: 'منتظم',
  suspended: 'موقوف مؤقتاً',
  graduated: 'متخرج',
};

export const TEACHER_STATUS_LABEL: Record<Teacher['status'], string> = {
  active: 'على رأس العمل',
  leave: 'إجازة',
};

export const BRANCH_STATUS_LABEL: Record<Branch['status'], string> = {
  active: 'تشغيل نشط',
  expansion: 'قيد التوسع',
  suspended: 'موقوف إدارياً',
};

export const SUBSCRIPTION_PLAN_LABEL: Record<SubscriptionPlan, string> = {
  starter: 'الباقة الأساسية',
  pro: 'الباقة المتقدمة',
  enterprise: 'باقة المؤسسات',
  unlimited: 'باقة مفتوحة (بدون حدود)',
};

export const INVOICE_STATUS_LABEL: Record<Invoice['status'], string> = {
  paid: 'مدفوعة',
  pending: 'قيد الانتظار',
  overdue: 'متأخرة',
};

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  super_admin: 'مالك المنصة والإدارة',
  branch_manager: 'مدير مدرسة / فرع',
  teacher: 'معلم',
  accountant: 'محاسب مالي',
  parent: 'ولي أمر',
  student: 'طالب',
};

export const ANNOUNCEMENT_AUDIENCE_LABEL: Record<AnnouncementAudience, string> = {
  all: 'الجميع',
  teachers: 'الكادر التعليمي',
  parents: 'أولياء الأمور',
  students: 'الطلاب',
};

export const EXPENSE_CATEGORY_LABEL: Record<Expense['category'], string> = {
  payroll: 'الرواتب والمكافآت',
  maintenance: 'الصيانة والأعطال',
  procurement: 'المشتريات والموردون',
  utilities: 'التشغيل والمرافق',
};

export const PARENT_REQUEST_TYPE_LABEL: Record<ParentRequest['type'], string> = {
  leave: 'تبرير غياب / إجازة',
  trip_approval: 'موافقة رحلة مدرسية',
  document_request: 'طلب شهادة / وثيقة',
  meeting_request: 'طلب موعد مع المعلم',
};

export const STORE_CATEGORY_LABEL: Record<StoreProduct['category'], string> = {
  books: 'كتب ومناهج',
  uniform: 'الزي المدرسي',
  stationery: 'قرطاسية وأدوات',
};

export const CERT_TYPE_LABEL: Record<DigitalCertificate['type'], string> = {
  excellence: 'شهادة تفوق',
  transcript: 'كشف درجات معتمد',
  participation: 'شهادة مشاركة',
  graduation: 'وثيقة تخرج',
};

export const SECURITY_CATEGORY_LABEL: Record<SecurityAlert['category'], string> = {
  login_anomaly: 'دخول من موقع أو وقت غير معتاد',
  device_limit: 'تجاوز حد الأجهزة المسموح',
  permission_change: 'تعديل صلاحيات حساب',
  student_file_access: 'تنبيه وصول لملفات الطلاب',
  brute_force: 'محاولات دخول فاشلة متكررة',
  tenant_isolation: 'محاولة تجاوز عزل المدارس',
};

export const STAFF_CATEGORY_LABEL: Record<StaffCategory, string> = {
  principal: 'مدير مدرسة',
  vice_principal: 'معاون مدير',
  permanent_teacher: 'معلم / مدرس دائم',
  per_lesson_teacher: 'معلم بنظام الحصص',
  hourly_teacher: 'معلم بالساعة',
  subject_teacher: 'معلم لمادة واحدة',
  admin_staff: 'موظف إداري',
  exam_proctor: 'مراقب امتحانات',
  supervisor: 'مشرف تربوي',
  temporary_staff: 'متعاون مؤقت',
};

export const PAY_MODEL_LABEL: Record<StaffPayModel, string> = {
  monthly_salary: 'راتب شهري ثابت',
  contract: 'عقد فصلي / سنوي',
  per_lesson: 'مبلغ مقابل كل حصة',
  hourly: 'أجر بالساعة',
  per_task: 'مكافأة لكل مهمة',
  per_exam: 'أجر لكل مراقبة / امتحان',
};

export const EXAM_TYPE_LABEL: Record<ExamCategoryType, string> = {
  daily: 'امتحان يومي',
  weekly: 'امتحان أسبوعي',
  monthly: 'امتحان شهري',
  midterm: 'امتحان نصفي',
  final: 'امتحان نهائي',
  mock: 'اختبار تجريبي',
  oral: 'امتحان شفهي',
  practical: 'امتحان عملي',
  online: 'امتحان إلكتروني ذكي',
  paper_upload: 'ورقة بيضاء / رفع حل ورقي',
};

export const ANSWER_MODE_LABEL: Record<ExamAnswerMode, string> = {
  system_direct: 'أسئلة تفاعلية داخل النظام',
  blank_sheet_hybrid: 'أسئلة + ورقة إجابة بيضاء رسم/كتابة',
  paper_photo_upload: 'حل ورقي خارجي ورفع صورة / PDF',
};

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح وخطأ',
  fill_blank: 'أكمل الفراغ',
  definition: 'سؤال تعريفي / مصطلح',
  essay: 'سؤال مقالي / شرح',
  math: 'سؤال رياضي / معادلات',
  image_diagram: 'سؤال بصورة / مخطط',
  reading_passage: 'قطعة قراءة واستيعاب',
  audio: 'سؤال استماع / صوتي',
  practical: 'مهمة عملية / مشروع',
};

export const PROCTOR_STATUS_LABEL: Record<ProctorSessionStatus, {label: string; tone: string}> = {
  not_entered: {label: 'لم يدخل بعد', tone: 'bg-slate-100 text-slate-700 border-slate-200'},
  in_room: {label: 'داخل القاعة', tone: 'bg-blue-50 text-blue-800 border-blue-200'},
  answering: {label: 'جاري الإجابة', tone: 'bg-indigo-50 text-indigo-800 border-indigo-200'},
  disconnected: {label: 'انقطع الاتصال', tone: 'bg-amber-50 text-amber-800 border-amber-200'},
  help_requested: {label: 'طلب مساعدة', tone: 'bg-rose-50 text-rose-800 border-rose-200'},
  submitted: {label: 'تم التسليم', tone: 'bg-teal-50 text-teal-800 border-teal-200'},
  exited: {label: 'خرج من الامتحان', tone: 'bg-red-50 text-red-800 border-red-200'},
  re_allowed: {label: 'أُعيد السماح بالدخول', tone: 'bg-emerald-50 text-emerald-800 border-emerald-200'},
};

export const ANNOUNCEMENT_CATEGORY_LABEL: Record<AnnouncementCategory, string> = {
  general: 'تعميم مدرسي عام',
  grade_section: 'إشعار لصف أو شعبة محددة',
  subject: 'إشعار خاص بمادة دراسية',
  parents: 'تنبيه خاص لأولياء الأمور',
  homework: 'واجب دراسي جديد',
  exam_schedule: 'موعد أو جدول امتحان',
  timetable_change: 'تغيير في جدول الحصص',
  results: 'إعلان النتائج والدرجات',
  absence: 'تنبيه غياب أو تأخر',
  fees: 'إشعار مالي ورسوم',
};

export const VIRTUAL_AGENT_META: Record<
  VirtualAgentRole,
  {title: string; subtitle: string; sampleQuestion: string}
> = {
  smart_principal: {
    title: 'المدير الذكي',
    subtitle: 'المؤشرات التنفيذية وانضباط المدرسة',
    sampleQuestion: 'ما هي أبرز أولويات الإدارة في هذه المدرسة اليوم؟',
  },
  smart_vice_principal: {
    title: 'المعاون الذكي',
    subtitle: 'المهام الإدارية والجدول وتوزيع الحصص',
    sampleQuestion: 'لخّص المهام التشغيلية والجداول التي تحتاج متابعة.',
  },
  smart_teacher: {
    title: 'المدرس الذكي',
    subtitle: 'شرح الدروس وخطط التقوية المعتمدة',
    sampleQuestion: 'اقترح خطة درس تفاعلية مبسطة لمعالجة ضعف الطلاب.',
  },
  exam_assistant: {
    title: 'مساعد الامتحانات',
    subtitle: 'بنوك الأسئلة ومراجعة توزيع الدرجات',
    sampleQuestion: 'ما أفضل توزيع لدرجات امتحان شهري شامل للأسئلة المقالية والموضوعية؟',
  },
  student_counselor: {
    title: 'المرشد الطلابي',
    subtitle: 'التوجيه التربوي والسلوك الإيجابي',
    sampleQuestion: 'كيف نحفز الطلاب المتراجعين دراسياً بأسلوب إرشادي فعال؟',
  },
  parent_assistant: {
    title: 'مساعد ولي الأمر',
    subtitle: 'استفسارات الدرجات والحضور والمواعيد',
    sampleQuestion: 'ما وضع الحضور والدرجات الحالي للطالب المحدد؟',
  },
  smart_accountant: {
    title: 'المحاسب الذكي',
    subtitle: 'التحصيل، الرسوم، ومستحقات الحصص',
    sampleQuestion: 'أعطني ملخص الإيرادات والمصروفات والتحصيل المتبقي.',
  },
  admissions_officer: {
    title: 'موظف التسجيل الذكي',
    subtitle: 'شروط القبول والطاقة الاستيعابية',
    sampleQuestion: 'ما هي السعة الاستيعابية المتبقية في المدرسة وشروط التسجيل؟',
  },
  tech_support: {
    title: 'الدعم الفني الذكي',
    subtitle: 'إرشادات القاعة الامتحانية والكاميرا',
    sampleQuestion: 'كيف يمكن للطالب استخدام ورقة الإجابة البيضاء عند انقطاع الإنترنت؟',
  },
};

export const PROMOTION_OUTCOME_LABEL: Record<PromotionOutcome, {label: string; tone: string}> = {
  passed: {label: 'ناجح', tone: 'text-teal-700 bg-teal-50 border-teal-200'},
  failed: {label: 'راسب', tone: 'text-rose-700 bg-rose-50 border-rose-200'},
  deferred: {label: 'مؤجل / غير مكتمل', tone: 'text-amber-700 bg-amber-50 border-amber-200'},
};

export const PROMOTION_BATCH_STATUS_LABEL: Record<PromotionBatchStatus, string> = {
  draft: 'مسودة',
  pending_approval: 'بانتظار اعتماد المدير',
  approved: 'معتمدة ونهائية',
  rolled_back: 'تم إلغاء المسودة',
};

export const DOC_TYPE_LABEL: Record<RegistryDocType, string> = {
  photo: 'صورة شخصية رسمية',
  id_card: 'وثيقة هوية / بطاقة',
  transcript: 'كشف درجات / شهادة سابقة',
  contract: 'عقد توظيف / تكليف',
  certificate: 'شهادة مؤهل / خبرة',
  decision: 'قرار إداري رسمي',
  other: 'مستند آخر',
};

export const ARCHIVE_CATEGORY_LABEL: Record<ArchiveCategory, string> = {
  withdrawn_student: 'طالب منسحب / منقول',
  graduated_student: 'طالب متخرج',
  resigned_staff: 'موظف مستقيل / منتهي خدمته',
  suspended_branch: 'فرع موقوف',
};

export const CHANGE_CATEGORY_LABEL: Record<ChangeRequestCategory, string> = {
  basic_info: 'بيانات أساسية وهوية',
  approved_grade: 'تعديل درجة معتمدة',
  stage_grade: 'تعديل صف أو شعبة',
  document: 'استبدال وثيقة حساسة',
  restore: 'استعادة سجل مؤرشف',
  transfer: 'نقل بين المدارس',
  exceptional_delete: 'إجراء حذف استثنائي',
};

export const TRANSFER_STATUS_LABEL: Record<StudentTransferRequest['status'], string> = {
  pending_source: 'بانتظار موافقة المدرسة الأصلية',
  pending_destination: 'بانتظار موافقة المدرسة المستقبلة',
  completed: 'مكتمل — تم نقل الملف التاريخي',
  rejected: 'مرفوض',
};

export const MATERIAL_TYPE_LABEL: Record<CurriculumMaterialType, string> = {
  lesson: 'درس منهجي',
  malzama: 'ملزمة دراسية',
  explanation: 'شرح مبسط ومفصل',
  qa: 'سؤال وجواب',
};



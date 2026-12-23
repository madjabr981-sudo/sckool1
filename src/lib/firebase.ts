import {initializeApp, getApps, getApp} from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {SchoolDatabase} from '../types.ts';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreClient(): Firestore {
  try {
    if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') {
      const ua = window.navigator.userAgent.toLowerCase();
      const isRestrictedMobileWebView =
        /fban|fbav|instagram|whatsapp|telegram|snapchat|line|micromessenger|wv\)/.test(ua);
      if (!isRestrictedMobileWebView) {
        return initializeFirestore(
          app,
          {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          },
          firebaseConfig.firestoreDatabaseId,
        );
      }
    }
  } catch {
    // Fallback if already initialized (e.g. hot reload) or IndexedDB restricted
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({prompt: 'select_account'});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

// Complete any pending redirect sign-in only on top-level navigation
if (typeof window !== 'undefined' && !isInsideIframe()) {
  void getRedirectResult(auth).catch(() => {
    // Ignore when no redirect flow was initiated
  });
}

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export class CloudAuthPopupBlockedError extends Error {
  code: string;
  inIframe: boolean;
  constructor(message: string, code = 'auth/popup-blocked') {
    super(message);
    this.code = code;
    this.inIframe = isInsideIframe();
  }
}

export function formatCloudError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code ?? '')
      : '';
  if (code === 'auth/popup-blocked' || raw.includes('auth/popup-blocked')) {
    return isInsideIframe()
      ? 'المتصفح حجب النافذة المنبثقة داخل إطار المعاينة (auth/popup-blocked). اضغط زر «فتح في نافذة مستقلة لتفعيل السحابة» بالأسفل أو فعّل النوافذ المنبثقة لهذا الموقع.'
      : 'المتصفح حجب نافذة تسجيل الدخول المنبثقة. يمكنك السماح بالنوافذ المنبثقة أو الضغط على «تسجيل الدخول بالتوجيه المباشر».';
  }
  if (code === 'auth/popup-closed-by-user' || raw.includes('auth/popup-closed-by-user')) {
    return 'تم إغلاق نافذة Google قبل إكمال المصادقة. اضغط الزر مرة أخرى للمتابعة.';
  }
  if (code === 'auth/unauthorized-domain' || raw.includes('auth/unauthorized-domain')) {
    return 'هذا النطاق غير مضاف في قائمة النطاقات المصرح بها في Firebase Authentication. أضف النطاق الحالي في إعدادات Firebase Console.';
  }
  if (code === 'auth/network-request-failed' || raw.includes('auth/network-request-failed')) {
    return 'لا يوجد اتصال نشط بالإنترنت حالياً. تم حفظ بياناتك محلياً وستتم المزامنة السحابية تلقائياً عند عودة الشبكة.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'تم بلوغ الحد اليومي المجاني لقاعدة Firebase Firestore (يُعاد الضبط تلقائياً منتصف الليل بتوقيت المحيط الهادئ). البيانات محفوظة محلياً.';
  }
  if (raw.includes('Missing or insufficient permissions') || code === 'permission-denied') {
    return 'تعذر التزامن السحابي بسبب صلاحيات قاعدة البيانات (Missing or insufficient permissions). تأكد من تسجيل الدخول بحساب Google موثق وإعادة المحاولة.';
  }
  return raw || 'تعذر الاتصال بالسحابة.';
}

export function subscribeFirebaseAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInCloudSyncGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, googleAuthProvider);
    return result.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code?: unknown}).code ?? '')
        : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      if (!isInsideIframe()) {
        // Outside iframe, fall back automatically to redirect flow
        await signInWithRedirect(auth, googleAuthProvider);
        throw new CloudAuthPopupBlockedError(
          'جاري تحويلك لإتمام تسجيل الدخول عبر Google...',
          'auth/redirect-started',
        );
      }
      throw new CloudAuthPopupBlockedError(formatCloudError(err), code);
    }
    throw new Error(formatCloudError(err));
  }
}

export async function signInCloudSyncGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleAuthProvider);
}

export async function signOutCloudSyncGoogle(): Promise<void> {
  await signOut(auth);
}

function sanitizeFirestoreId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function stripUndefinedAndBoundDeep<T>(val: T, depth = 0): T {
  if (depth > 12) return val;
  if (typeof val === 'string') {
    // Prevent giant base64 image/file blobs from exceeding Firestore's 1MB document limit
    if (val.startsWith('data:') && val.length > 12000) {
      return '' as unknown as T;
    }
    return (val.length > 24000 ? val.slice(0, 24000) : val) as unknown as T;
  }
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedAndBoundDeep(item, depth + 1)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedAndBoundDeep(v, depth + 1);
      }
    }
    return out as T;
  }
  return val;
}

export async function ensureCloudAdminProfile(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  const uid = sanitizeFirestoreId(user.uid, 'adm');
  const ref = doc(db, 'admins', uid);
  const email = (user.email ?? 'admin@school.local').slice(0, 200);
  const displayName = (user.displayName ?? user.email ?? 'مدير السحابة').slice(0, 120) || 'مدير السحابة';
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        email,
        displayName,
        role: 'super_admin',
        updatedAt: serverTimestamp(),
      });
      return true;
    }
    await setDoc(ref, {
      uid,
      email,
      displayName,
      role: 'super_admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Non-bootstrap Google accounts cannot self-register into shared /admins (security rule),
    // and will instead use isolated per-user /userWorkspaces/{uid}/sections seamlessly!
    return false;
  }
}

const SYNC_SECTION_KEYS = [
  'branches',
  'teachers',
  'students',
  'courses',
  'curriculumLessons',
  'studioLessons',
  'onlineExams',
  'grades',
  'attendance',
  'invoices',
  'expenses',
  'announcements',
  'studentAdmissions',
  'parentRequests',
  'libraryBooks',
  'behaviorRecords',
  'busRoutes',
  'certificates',
  'walletTransactions',
  'storeProducts',
  'storeOrders',
  'adminTasks',
] as const;

async function upsertWorkspaceSectionDoc(
  pathSegments: [string, ...string[]],
  sectionKey: string,
  revision: number,
  ownerUid: string,
  items: unknown[],
): Promise<void> {
  const ref = doc(db, ...pathSegments);
  const fullPath = pathSegments.join('/');
  let exists = false;
  let matchesExistingSchema = false;

  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
    if (exists) {
      const existingData = snap.data() as Record<string, unknown> | undefined;
      matchesExistingSchema =
        Boolean(existingData) &&
        existingData?.ownerUid === ownerUid &&
        existingData?.sectionKey === sectionKey &&
        existingData?.createdAt != null;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, fullPath);
  }

  if (exists) {
    if (!matchesExistingSchema) {
      // Skip incompatible legacy document without blocking other sections
      return;
    }
    try {
      await updateDoc(ref, {
        revision,
        items,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, fullPath);
    }
    return;
  }

  try {
    await setDoc(ref, {
      sectionKey,
      revision,
      ownerUid,
      items,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, fullPath);
  }
}

export async function pushDatabaseToFirestore(user: User, data: SchoolDatabase): Promise<number> {
  if (!user.emailVerified) {
    throw new Error('يجب أن يكون حساب Google موثقاً للمزامنة السحابية.');
  }
  const rawRev = Number(data.revision);
  const revision = Number.isFinite(rawRev) && rawRev >= 0 ? Math.floor(rawRev) : Date.now();
  const uid = sanitizeFirestoreId(user.uid, 'usr');
  const isSharedAdmin = await ensureCloudAdminProfile(user);

  // 1. Always sync to isolated per-user workspace backup (works for ANY verified Google account)
  for (const key of SYNC_SECTION_KEYS) {
    const rawList = data[key];
    if (!Array.isArray(rawList)) continue;
    const boundedItems = stripUndefinedAndBoundDeep(rawList.slice(0, 800));
    await upsertWorkspaceSectionDoc(
      ['userWorkspaces', uid, 'sections', key],
      key,
      revision,
      user.uid,
      boundedItems,
    );
  }

  await upsertWorkspaceSectionDoc(
    ['userWorkspaces', uid, 'sections', 'settings_meta'],
    'settings_meta',
    revision,
    user.uid,
    [
      stripUndefinedAndBoundDeep({
        companyName: data.companyName,
        academicYear: data.academicYear,
        settings: data.settings ?? {},
      }),
    ],
  );

  // 2. If user is a verified shared platform admin, also mirror normalized /schools, /studyMaterials, and /workspaceSections
  if (isSharedAdmin) {
    try {
      for (const branch of data.branches.slice(0, 100)) {
        const schoolId = sanitizeFirestoreId(branch.id, 'br');
        const schoolRef = doc(db, 'schools', schoolId);
        const safeStatus = (['active', 'expansion', 'suspended'] as const).includes(
          branch.status as 'active' | 'expansion' | 'suspended',
        )
          ? branch.status
          : 'active';
        const payload = {
          schoolCode: String(branch.schoolCode || schoolId).slice(0, 40) || schoolId,
          name: String(branch.name || 'مدرسة').slice(0, 200) || 'مدرسة',
          city: String(branch.city || 'عام').slice(0, 100) || 'عام',
          director: String(branch.director || 'الإدارة').slice(0, 120) || 'الإدارة',
          status: safeStatus,
        };
        const snap = await getDoc(schoolRef);
        if (snap.exists()) {
          if (snap.data()?.ownerUid === user.uid) {
            await updateDoc(schoolRef, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await setDoc(schoolRef, {
            id: schoolId,
            ...payload,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const courseById = new Map(data.courses.map((c) => [c.id, c.title]));
      for (const mat of (data.curriculumLessons ?? []).slice(0, 100)) {
        const matId = sanitizeFirestoreId(mat.id, 'cur');
        const matRef = doc(db, 'studyMaterials', matId);
        const safeMatType = (['lesson', 'malzama', 'explanation', 'qa'] as const).includes(
          mat.materialType as 'lesson' | 'malzama' | 'explanation' | 'qa',
        )
          ? mat.materialType
          : 'lesson';
        const payload = {
          branchId: sanitizeFirestoreId(mat.branchId || 'br-1', 'br'),
          courseTitle: String(courseById.get(mat.courseId) || mat.courseId || 'منهج عام').slice(0, 200) || 'منهج عام',
          grade: String(mat.grade || 'عام').slice(0, 100) || 'عام',
          materialType: safeMatType,
          title: String(mat.title || 'درس منهجي').slice(0, 240) || 'درس منهجي',
          approvedBy: String(mat.approvedBy || 'المعلم').slice(0, 120) || 'المعلم',
          content: String(mat.content || 'محتوى الدرس').slice(0, 25000) || 'محتوى الدرس',
          isPublic: true,
        };
        const snap = await getDoc(matRef);
        if (snap.exists()) {
          if (snap.data()?.ownerUid === user.uid) {
            await updateDoc(matRef, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await setDoc(matRef, {
            id: matId,
            ...payload,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const key of SYNC_SECTION_KEYS) {
        const rawList = data[key];
        if (!Array.isArray(rawList)) continue;
        const boundedItems = stripUndefinedAndBoundDeep(rawList.slice(0, 800));
        await upsertWorkspaceSectionDoc(
          ['workspaceSections', key],
          key,
          revision,
          user.uid,
          boundedItems,
        );
      }

      await upsertWorkspaceSectionDoc(
        ['workspaceSections', 'settings_meta'],
        'settings_meta',
        revision,
        user.uid,
        [
          stripUndefinedAndBoundDeep({
            companyName: data.companyName,
            academicYear: data.academicYear,
            settings: data.settings ?? {},
          }),
        ],
      );
    } catch {
      // Optional shared mirror failed (e.g. pre-existing remix docs owned by previous UID);
      // per-user /userWorkspaces/{uid}/sections sync already succeeded cleanly.
    }
  }

  return revision;
}

function parseSectionDocs(
  docs: Array<{data: () => unknown}>,
): Partial<SchoolDatabase> | null {
  if (docs.length === 0) return null;
  const restored: Partial<SchoolDatabase> & Record<string, unknown> = {};
  let maxRevision = 0;
  for (const d of docs) {
    const payload = d.data() as {
      sectionKey?: string;
      revision?: number;
      items?: unknown[];
    };
    if (typeof payload.revision === 'number' && payload.revision > maxRevision) {
      maxRevision = payload.revision;
    }
    if (payload.sectionKey === 'settings_meta' && Array.isArray(payload.items) && payload.items[0]) {
      const meta = payload.items[0] as Record<string, unknown>;
      if (typeof meta.companyName === 'string') restored.companyName = meta.companyName;
      if (typeof meta.academicYear === 'string') restored.academicYear = meta.academicYear;
      if (meta.settings && typeof meta.settings === 'object') {
        restored.settings = meta.settings as SchoolDatabase['settings'];
      }
    } else if (payload.sectionKey && Array.isArray(payload.items)) {
      restored[payload.sectionKey] = payload.items;
    }
  }
  if (maxRevision > 0) restored.revision = maxRevision;
  return restored;
}

export async function pullDatabaseFromFirestore(user: User): Promise<Partial<SchoolDatabase> | null> {
  if (!user.emailVerified) return null;
  const uid = sanitizeFirestoreId(user.uid, 'usr');
  const userPath = `userWorkspaces/${uid}/sections`;
  try {
    const userQ = query(
      collection(db, 'userWorkspaces', uid, 'sections'),
      where('ownerUid', '==', user.uid),
      limit(50),
    );
    const userSnap = await getDocs(userQ);
    if (!userSnap.empty) {
      return parseSectionDocs(userSnap.docs);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, userPath);
  }

  const sharedPath = 'workspaceSections';
  try {
    const q = query(
      collection(db, sharedPath),
      where('ownerUid', '==', user.uid),
      limit(50),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return parseSectionDocs(snap.docs);
    }
    return null;
  } catch {
    return null;
  }
}

export function subscribeWorkspaceCloudChanges(
  user: User | null,
  onRemoteRevision: (revision: number) => void,
) {
  if (!user || !user.emailVerified) return () => {};
  const uid = sanitizeFirestoreId(user.uid, 'usr');
  const path = `userWorkspaces/${uid}/sections`;
  const q = query(
    collection(db, 'userWorkspaces', uid, 'sections'),
    where('ownerUid', '==', user.uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      let maxRev = 0;
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as {revision?: number};
        if (typeof d.revision === 'number' && d.revision > maxRev) {
          maxRev = d.revision;
        }
      });
      if (maxRev > 0) {
        onRemoteRevision(maxRev);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

import type {SchoolDatabase, UserRole} from '../types.ts';

export interface OfflineOutboxItem {
  id: string;
  opKey: string;
  userId: string;
  role: UserRole;
  branchScope: string;
  method: string;
  url: string;
  body?: string;
  label: string;
  createdAt: number;
  retryCount: number;
  lastError?: string;
}

const IDB_NAME = 'smart_school_offline_db_v1';
const IDB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_OUTBOX = 'outbox';
const OUTBOX_LS_FALLBACK_KEY = 'smart_school_outbox_fallback_v1';

type OutboxListener = (items: OfflineOutboxItem[]) => void;
const outboxListeners = new Set<OutboxListener>();
let cachedOutboxSnapshot: OfflineOutboxItem[] = [];
let channel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    try {
      channel = new BroadcastChannel('smart_school_cross_tab_v1');
      channel.onmessage = (ev) => {
        if (ev.data?.type === 'outbox-updated') {
          void refreshOutboxSnapshot();
        }
      };
    } catch {
      channel = null;
    }
  }
  return channel;
}

function openOfflineIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, {keyPath: 'id'});
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readOutboxFallback(): OfflineOutboxItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OUTBOX_LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineOutboxItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutboxFallback(items: OfflineOutboxItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OUTBOX_LS_FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

function notifyOutboxListeners(items: OfflineOutboxItem[]) {
  cachedOutboxSnapshot = items;
  for (const listener of outboxListeners) {
    listener(items);
  }
}

export async function refreshOutboxSnapshot(): Promise<OfflineOutboxItem[]> {
  const idb = await openOfflineIdb();
  if (!idb) {
    const fallback = readOutboxFallback().sort((a, b) => a.createdAt - b.createdAt);
    notifyOutboxListeners(fallback);
    return fallback;
  }
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(STORE_OUTBOX, 'readonly');
      const store = tx.objectStore(STORE_OUTBOX);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = ((req.result as OfflineOutboxItem[]) ?? []).sort(
          (a, b) => a.createdAt - b.createdAt,
        );
        writeOutboxFallback(items);
        notifyOutboxListeners(items);
        resolve(items);
      };
      req.onerror = () => {
        const fallback = readOutboxFallback().sort((a, b) => a.createdAt - b.createdAt);
        notifyOutboxListeners(fallback);
        resolve(fallback);
      };
    } catch {
      const fallback = readOutboxFallback().sort((a, b) => a.createdAt - b.createdAt);
      notifyOutboxListeners(fallback);
      resolve(fallback);
    }
  });
}

export function subscribeOutbox(listener: OutboxListener): () => void {
  outboxListeners.add(listener);
  listener(cachedOutboxSnapshot);
  void refreshOutboxSnapshot();
  getBroadcastChannel();
  return () => {
    outboxListeners.delete(listener);
  };
}

export function getCachedOutboxCount(): number {
  return cachedOutboxSnapshot.length;
}

export async function enqueueOfflineOp(
  op: Omit<OfflineOutboxItem, 'id' | 'createdAt' | 'retryCount'>,
): Promise<OfflineOutboxItem> {
  const item: OfflineOutboxItem = {
    ...op,
    id: `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    retryCount: 0,
  };
  const idb = await openOfflineIdb();
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } else {
    const list = readOutboxFallback();
    list.push(item);
    writeOutboxFallback(list);
  }
  await refreshOutboxSnapshot();
  getBroadcastChannel()?.postMessage({type: 'outbox-updated'});
  return item;
}

async function removeOfflineOp(id: string): Promise<void> {
  const idb = await openOfflineIdb();
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } else {
    writeOutboxFallback(readOutboxFallback().filter((i) => i.id !== id));
  }
}

async function updateOfflineOp(item: OfflineOutboxItem): Promise<void> {
  const idb = await openOfflineIdb();
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  } else {
    writeOutboxFallback(readOutboxFallback().map((i) => (i.id === item.id ? item : i)));
  }
}

export async function clearOfflineOutbox(): Promise<void> {
  const idb = await openOfflineIdb();
  if (idb) {
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(STORE_OUTBOX, 'readwrite');
        tx.objectStore(STORE_OUTBOX).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  writeOutboxFallback([]);
  await refreshOutboxSnapshot();
  getBroadcastChannel()?.postMessage({type: 'outbox-updated'});
}

export async function saveIdbValue<T>(key: string, value: T): Promise<void> {
  const idb = await openOfflineIdb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadIdbValue<T>(key: string): Promise<T | null> {
  const idb = await openOfflineIdb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDbCacheKey(userId: string, role: UserRole, branchScope: string): string {
  return `db_snapshot_${userId}_${role}_${branchScope}`;
}

export async function flushOfflineOutbox(
  replayFn: (item: OfflineOutboxItem) => Promise<{ok: boolean; status: number; error?: string}>,
): Promise<{syncedCount: number; remainingCount: number; lastError?: string}> {
  const items = await refreshOutboxSnapshot();
  if (items.length === 0) {
    return {syncedCount: 0, remainingCount: 0};
  }
  let syncedCount = 0;
  let lastError: string | undefined;

  for (const item of items) {
    try {
      const res = await replayFn(item);
      if (res.ok) {
        await removeOfflineOp(item.id);
        syncedCount += 1;
      } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
        // Non-retryable client validation error; drop so it doesn't block subsequent items
        lastError = res.error;
        await removeOfflineOp(item.id);
      } else {
        await updateOfflineOp({
          ...item,
          retryCount: item.retryCount + 1,
          lastError: res.error ?? 'Network unavailable',
        });
        lastError = res.error;
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network unavailable';
      await updateOfflineOp({
        ...item,
        retryCount: item.retryCount + 1,
        lastError,
      });
      break;
    }
  }

  const remaining = await refreshOutboxSnapshot();
  getBroadcastChannel()?.postMessage({type: 'outbox-updated'});
  return {syncedCount, remainingCount: remaining.length, lastError};
}

/**
 * Applies a queued mutation optimistically to the local SchoolDatabase snapshot
 * so users working completely offline see changes instantly without waiting for internet.
 */
export function applyOfflineMutationOptimistic(
  db: SchoolDatabase,
  method: string,
  url: string,
  bodyObj: Record<string, unknown> | undefined,
): {db: SchoolDatabase; response: unknown} {
  const next: SchoolDatabase = {
    ...db,
    revision: (db.revision ?? 1) + 1,
  };
  const nowIso = new Date().toISOString().slice(0, 10);
  const nowFull = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const tempId = `loc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  // Settings update
  if (method === 'PATCH' && url === '/api/settings' && bodyObj) {
    const updatedSettings = {...(next.settings ?? {}), ...bodyObj} as SchoolDatabase['settings'];
    next.settings = updatedSettings;
    if (typeof bodyObj.companyName === 'string') next.companyName = bodyObj.companyName;
    if (typeof bodyObj.academicYear === 'string') next.academicYear = bodyObj.academicYear;
    return {db: next, response: updatedSettings};
  }

  // Students CRUD
  if (method === 'POST' && url === '/api/students' && bodyObj) {
    const created = {
      id: tempId,
      studentCode: `STD-OFF-${Math.floor(1000 + Math.random() * 9000)}`,
      enrolledAt: nowIso,
      walletBalance: 0,
      rewardPoints: 0,
      ...bodyObj,
    } as SchoolDatabase['students'][number];
    next.students = [created, ...next.students];
    return {db: next, response: created};
  }
  if (method === 'PATCH' && url.startsWith('/api/students/') && bodyObj) {
    const id = url.split('/').pop() ?? '';
    let updated: unknown = null;
    next.students = next.students.map((s) => {
      if (s.id !== id) return s;
      updated = {...s, ...bodyObj};
      return updated as typeof s;
    });
    return {db: next, response: updated ?? {id, ...bodyObj}};
  }
  if (method === 'DELETE' && url.startsWith('/api/students/')) {
    const id = url.split('/').pop() ?? '';
    next.students = next.students.filter((s) => s.id !== id);
    return {db: next, response: {ok: true}};
  }

  // Teachers CRUD
  if (method === 'POST' && url === '/api/teachers' && bodyObj) {
    const created = {
      id: tempId,
      employeeCode: `TCH-OFF-${Math.floor(100 + Math.random() * 900)}`,
      ...bodyObj,
    } as SchoolDatabase['teachers'][number];
    next.teachers = [created, ...next.teachers];
    return {db: next, response: created};
  }
  if (method === 'PATCH' && url.startsWith('/api/teachers/') && !url.endsWith('/approve-payroll') && bodyObj) {
    const id = url.split('/').pop() ?? '';
    let updated: unknown = null;
    next.teachers = next.teachers.map((t) => {
      if (t.id !== id) return t;
      updated = {...t, ...bodyObj};
      return updated as typeof t;
    });
    return {db: next, response: updated ?? {id, ...bodyObj}};
  }

  // Attendance batch
  if (method === 'POST' && url === '/api/attendance/batch' && bodyObj) {
    const date = String(bodyObj.date ?? nowIso);
    const records = Array.isArray(bodyObj.records)
      ? (bodyObj.records as Array<{studentId: string; branchId: string; status: 'present' | 'absent' | 'late'; note?: string}>)
      : [];
    const byStudent = new Map(records.map((r) => [r.studentId, r]));
    const kept = next.attendance.filter((a) => !(a.date === date && byStudent.has(a.studentId)));
    const added = records.map((r, idx) => ({
      id: `${tempId}-${idx}`,
      date,
      branchId: r.branchId,
      studentId: r.studentId,
      status: r.status,
      note: r.note ?? '',
    }));
    next.attendance = [...added, ...kept];
    return {db: next, response: {attendance: next.attendance, messages: next.messages}};
  }

  // Invoices & Expenses
  if (method === 'POST' && url === '/api/invoices' && bodyObj) {
    const student = next.students.find((s) => s.id === bodyObj.studentId);
    const created = {
      id: tempId,
      invoiceNumber: `INV-OFF-${Math.floor(1000 + Math.random() * 9000)}`,
      branchId: student?.branchId ?? next.branches[0]?.id ?? 'br-1',
      status: 'pending' as const,
      paidAt: null,
      ...bodyObj,
    } as SchoolDatabase['invoices'][number];
    next.invoices = [created, ...next.invoices];
    return {db: next, response: created};
  }
  if (method === 'PATCH' && url.endsWith('/pay')) {
    const parts = url.split('/');
    const id = parts[parts.length - 2] ?? '';
    let updated: unknown = null;
    next.invoices = next.invoices.map((inv) => {
      if (inv.id !== id) return inv;
      updated = {...inv, status: 'paid' as const, paidAt: nowIso};
      return updated as typeof inv;
    });
    return {db: next, response: updated ?? {id, status: 'paid', paidAt: nowIso}};
  }
  if (method === 'POST' && url === '/api/expenses' && bodyObj) {
    const created = {id: tempId, ...bodyObj} as SchoolDatabase['expenses'][number];
    next.expenses = [created, ...(next.expenses ?? [])];
    return {db: next, response: created};
  }

  // Grades
  if (method === 'POST' && url === '/api/grades' && bodyObj) {
    const student = next.students.find((s) => s.id === bodyObj.studentId);
    const created = {
      id: tempId,
      branchId: student?.branchId ?? next.branches[0]?.id ?? 'br-1',
      ...bodyObj,
    } as SchoolDatabase['grades'][number];
    next.grades = [created, ...next.grades];
    return {db: next, response: created};
  }

  // Announcements
  if (method === 'POST' && url === '/api/announcements' && bodyObj) {
    const created = {id: tempId, createdAt: nowIso, readBy: [], ...bodyObj} as unknown as SchoolDatabase['announcements'][number];
    next.announcements = [created, ...next.announcements];
    return {db: next, response: created};
  }

  // Tasks & Messages & Behavior & Gate
  if (method === 'POST' && url === '/api/tasks' && bodyObj) {
    const created = {id: tempId, status: 'pending' as const, ...bodyObj} as SchoolDatabase['adminTasks'][number];
    next.adminTasks = [created, ...(next.adminTasks ?? [])];
    return {db: next, response: created};
  }
  if (method === 'PATCH' && url.startsWith('/api/tasks/') && bodyObj) {
    const id = url.split('/').pop() ?? '';
    let updated: unknown = null;
    next.adminTasks = (next.adminTasks ?? []).map((t) => {
      if (t.id !== id) return t;
      updated = {...t, ...bodyObj};
      return updated as typeof t;
    });
    return {db: next, response: updated ?? {id, ...bodyObj}};
  }
  if (method === 'POST' && url === '/api/messages' && bodyObj) {
    const created = {id: tempId, createdAt: nowFull, ...bodyObj} as SchoolDatabase['messages'][number];
    next.messages = [created, ...(next.messages ?? [])];
    return {db: next, response: created};
  }
  if (method === 'POST' && url === '/api/behavior' && bodyObj) {
    const student = next.students.find((s) => s.id === bodyObj.studentId);
    const created = {
      id: tempId,
      branchId: student?.branchId ?? next.branches[0]?.id ?? 'br-1',
      date: nowIso,
      ...bodyObj,
    } as SchoolDatabase['behaviorRecords'][number];
    next.behaviorRecords = [created, ...(next.behaviorRecords ?? [])];
    return {db: next, response: created};
  }
  if (method === 'POST' && url === '/api/gate-logs' && bodyObj) {
    const student = next.students.find(
      (s) => s.id === bodyObj.studentCodeOrId || s.studentCode === bodyObj.studentCodeOrId,
    );
    const log = {
      id: tempId,
      studentId: student?.id ?? String(bodyObj.studentCodeOrId ?? ''),
      branchId: student?.branchId ?? next.branches[0]?.id ?? 'br-1',
      direction: (bodyObj.direction as 'in' | 'out') ?? 'in',
      timestamp: nowFull,
      pickupPerson: String(bodyObj.pickupPerson ?? ''),
      authorized: true,
      note: 'مسجل محلياً بدون إنترنت (بانتظار المزامنة)',
    };
    next.gateLogs = [log, ...(next.gateLogs ?? [])];
    return {db: next, response: {log, messages: next.messages}};
  }

  return {db: next, response: {ok: true, id: tempId, ...(bodyObj ?? {})}};
}

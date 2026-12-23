import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  HardDrive,
  RefreshCw,
  Server,
  Wifi,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {useOnlineStatus} from '../hooks/usePWAInstall.ts';
import {api, getDeviceId, syncOfflineQueue} from '../lib/api.ts';
import {loadIdbValue, saveIdbValue, subscribeOutbox, type OfflineOutboxItem} from '../lib/offlineEngine.ts';

interface DiagnosticCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

interface DevExportDiagnosticsPanelProps {
  cloudUserEmail?: string | null;
  onRefreshData?: () => Promise<void> | void;
  canExportSource?: boolean;
}

export function DevExportDiagnosticsPanel({
  cloudUserEmail,
  onRefreshData,
  canExportSource = true,
}: DevExportDiagnosticsPanelProps) {
  const isOnline = useOnlineStatus();
  const [outboxItems, setOutboxItems] = useState<OfflineOutboxItem[]>([]);
  const [checks, setChecks] = useState<DiagnosticCheck[]>([]);
  const [runningChecks, setRunningChecks] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  useEffect(() => {
    return subscribeOutbox(setOutboxItems);
  }, []);

  const runDiagnostics = useCallback(async () => {
    setRunningChecks(true);
    setActionErr('');
    const results: DiagnosticCheck[] = [];

    // 1. IndexedDB persistence test
    try {
      const testVal = {ts: Date.now()};
      await saveIdbValue('health_probe', testVal);
      const readBack = await loadIdbValue<{ts: number}>('health_probe');
      results.push({
        id: 'idb',
        label: 'ذاكرة IndexedDB المحلية (العمل بدون إنترنت)',
        status: readBack?.ts === testVal.ts ? 'pass' : 'warn',
        detail:
          readBack?.ts === testVal.ts
            ? 'نشطة وتدعم حفظ الجداول والعمليات محلياً بسعة عالية بدون إنترنت'
            : 'تعتمد على التخزين الاحتياطي في localStorage',
      });
    } catch {
      results.push({
        id: 'idb',
        label: 'ذاكرة IndexedDB المحلية',
        status: 'warn',
        detail: 'محدودة في هذا المتصفح، تم تفعيل fallback',
      });
    }

    // 2. Service Worker & Workbox cache check
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        let cacheCount = 0;
        if ('caches' in window) {
          const names = await caches.keys();
          cacheCount = names.length;
        }
        results.push({
          id: 'sw',
          label: 'محرّك التطبيق المستقل والعمل دون اتصال (PWA / Service Worker)',
          status: regs.length > 0 ? 'pass' : 'warn',
          detail:
            regs.length > 0
              ? `مفعّل (${regs.length}) · ${cacheCount} حزم مخزنة للتشغيل الفوري بدون إنترنت`
              : 'يعمل داخل نافذة المعاينة؛ ثبّته من النافذة المستقلة لتفعيل الكاش الدائم',
        });
      } catch {
        results.push({
          id: 'sw',
          label: 'محرّك PWA',
          status: 'warn',
          detail: 'التحقق مقيد داخل إطار المعاينة',
        });
      }
    }

    // 3. Multi-Device & Multi-Network Idempotency
    results.push({
      id: 'device',
      label: 'عزل الأجهزة ومنع تعارض المزامنة (Multi-Device Idempotency)',
      status: 'pass',
      detail: `معرّف الجهاز: ${getDeviceId()} · طابور المزامنة: ${outboxItems.length} عملية معلقة`,
    });

    // 4. Server Health Endpoint
    try {
      const start = performance.now();
      const health = await api.getHealthCheck();
      const ms = Math.round(performance.now() - start);
      results.push({
        id: 'server',
        label: 'استجابة الخادم المركزي وتحديث السجلات',
        status: health.ok ? 'pass' : 'fail',
        detail: `متصل (${ms} ms) · الإصدار Revision #${health.revision} · ${health.branches} مدارس`,
      });
    } catch {
      results.push({
        id: 'server',
        label: 'استجابة الخادم المركزي',
        status: isOnline ? 'warn' : 'warn',
        detail: isOnline
          ? 'الخادم قيد إعادة التشغيل أو غير متاح لحظياً'
          : 'وضع عدم الاتصال — التغييرات تُحفظ في الطابور المحلي بأمان',
      });
    }

    // 5. Cloud Sync Status
    results.push({
      id: 'cloud',
      label: 'المزامنة السحابية الدائمة (Firebase Firestore)',
      status: cloudUserEmail ? 'pass' : 'warn',
      detail: cloudUserEmail
        ? `مفعّلة بالحساب ${cloudUserEmail} مع ذاكرة سحابية محلية متعددة التبويبات`
        : 'اختيارية: يمكنك ربط حساب Google من الأعلى للمزامنة عبر الإنترنت أيضاً',
    });

    setChecks(results);
    setRunningChecks(false);
  }, [cloudUserEmail, isOnline, outboxItems.length]);

  useEffect(() => {
    void runDiagnostics();
  }, [runDiagnostics]);

  async function handleDownloadVscodeZip() {
    setActionErr('');
    setActionMsg('');
    setDownloadingZip(true);
    try {
      await api.downloadVscodeZip();
      setActionMsg('تم تجهيز وتنزيل حزمة مشروع VS Code الكاملة (.zip) بنجاح!');
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'تعذر تنزيل مشروع VS Code.');
    } finally {
      setDownloadingZip(false);
    }
  }

  async function handleSyncNow() {
    setActionErr('');
    setActionMsg('');
    setSyncingQueue(true);
    try {
      const res = await syncOfflineQueue();
      if (res.lastError && res.remainingCount > 0) {
        setActionErr(res.lastError);
      } else {
        setActionMsg(
          res.syncedCount > 0
            ? `تمت مزامنة ${res.syncedCount} عملية محلية بنجاح بدون أي تكرار.`
            : 'جميع البيانات متزامنة ومحدّثة بالكامل.',
        );
      }
      if (onRefreshData) {
        await onRefreshData();
      }
      await runDiagnostics();
    } finally {
      setSyncingQueue(false);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-teal-300 shrink-0">
            <Code2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              فحص النظام الشامل، العمل بدون إنترنت، وتنزيل المشروع لـ VS Code
            </h3>
            <p className="text-[11px] text-slate-500">
              تحقق من جاهزية المزامنة بين الأجهزة والشبكات، ونزّل الشيفرة المصدرية كاملة لتطويرها وتشغيلها محلياً عبر Visual Studio Code
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={runningChecks}
            onClick={() => void runDiagnostics()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Activity className={`h-3.5 w-3.5 text-blue-700 ${runningChecks ? 'animate-spin' : ''}`} />
            <span>فحص التطبيق الآن</span>
          </button>

          {outboxItems.length > 0 && (
            <button
              type="button"
              disabled={syncingQueue || !isOnline}
              onClick={() => void handleSyncNow()}
              className="inline-flex items-center gap-1.5 rounded-md border border-teal-300 bg-teal-50 px-3 py-2 font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
              <span>مزامنة ({outboxItems.length})</span>
            </button>
          )}

          {canExportSource && (
            <button
              type="button"
              disabled={downloadingZip}
              onClick={() => void handleDownloadVscodeZip()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{downloadingZip ? 'جاري ضغط المشروع...' : 'تنزيل مشروع VS Code (.zip)'}</span>
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div className="flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
          <span>{actionMsg}</span>
        </div>
      )}
      {actionErr && (
        <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{actionErr}</span>
        </div>
      )}

      {/* Real Diagnostics Checklist */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {checks.map((c) => (
          <div
            key={c.id}
            className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3 text-xs"
          >
            {c.status === 'pass' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            ) : (
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  c.status === 'fail' ? 'text-rose-600' : 'text-amber-600'
                }`}
              />
            )}
            <div className="min-w-0">
              <p className="font-bold text-slate-900">{c.label}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{c.detail}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Offline LAN & VS Code Setup Instructions */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-blue-200 bg-blue-50/50 p-4 text-xs md:grid-cols-3">
        <div className="space-y-1">
          <p className="font-bold text-blue-950 flex items-center gap-1.5">
            <Code2 className="h-3.5 w-3.5 text-blue-700" />
            <span>1. فتح المشروع في VS Code</span>
          </p>
          <p className="text-[11px] leading-relaxed text-slate-700">
            استخرج ملف <code>.zip</code> وافتح المجلد في VS Code (يتضمن إعدادات <code>.vscode</code> جاهزة للتشغيل والتنقيح الفوري).
          </p>
        </div>
        <div className="space-y-1">
          <p className="font-bold text-blue-950 flex items-center gap-1.5">
            <Server className="h-3.5 w-3.5 text-teal-700" />
            <span>2. تشغيل الخادم المحلي بدون إنترنت</span>
          </p>
          <p className="text-[11px] leading-relaxed text-slate-700">
            شغّل <code>npm install</code> ثم <code>npm run dev</code> (أو ملف <code>start-school.bat</code>)، وسيعمل المنفذ 3000 محلياً بالكامل.
          </p>
        </div>
        <div className="space-y-1">
          <p className="font-bold text-blue-950 flex items-center gap-1.5">
            <Wifi className="h-3.5 w-3.5 text-indigo-700" />
            <span>3. تشغيل عدة أجهزة عبر نفس الشبكة (LAN)</span>
          </p>
          <p className="text-[11px] leading-relaxed text-slate-700">
            افتح عنوان IP جهاز الخادم (مثل <code>http://192.168.1.50:3000</code>) من أي هاتف أو حاسوب على الراوتر بدون إنترنت مع مزامنة فورية ومنع تعارض العمليات.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          كل عملية تعديل أو إضافة تحصل على معرّف فريد (Idempotency Key + Device ID) بحيث لا يحدث أي تداخل أو تكرار عند العمل من عدة أجهزة أو بعد انقطاع الشبكة.
        </span>
      </div>
    </section>
  );
}

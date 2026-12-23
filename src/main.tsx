import {Component, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initPWAInstallListeners, setPWAStoreSWStatus} from './hooks/usePWAInstall.ts';
import {PreferencesProvider} from './lib/preferences.tsx';
import './index.css';

initPWAInstallListeners();

function isTopLevelContext(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

async function repairAppCacheAndReload() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore cleanup failures
  }
  window.location.reload();
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false, message: ''};

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'حدث خطأ غير متوقع في واجهة التطبيق.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#f3f6fb] p-4 text-slate-900"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-lg space-y-4">
            <h1 className="text-lg font-bold text-slate-900">تعذر عرض الصفحة مؤقتاً</h1>
            <p className="text-xs leading-relaxed text-slate-600">
              حدث خلل مؤقت أثناء تشغيل التطبيق أو قراءة الذاكرة المؤقتة. اضغط الزر أدناه لإعادة
              تنشيط التطبيق فوراً.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                إعادة تحميل التطبيق
              </button>
              <button
                type="button"
                onClick={() => void repairAppCacheAndReload()}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                تحديث الذاكرة المؤقتة والإصلاح
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Auto-recover on mobile/PWA if a cached HTML references outdated lazy chunks after an update
if (typeof window !== 'undefined') {
  const CHUNK_RETRY_KEY = 'smart_school_chunk_retry_v1';
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const last = Number(window.sessionStorage.getItem(CHUNK_RETRY_KEY) ?? 0);
      if (Date.now() - last > 15000) {
        window.sessionStorage.setItem(CHUNK_RETRY_KEY, String(Date.now()));
        void repairAppCacheAndReload();
      }
    } catch {
      window.location.reload();
    }
  });
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isTopLevelContext()) {
  if (import.meta.env.DEV) {
    // In dev preview mode, clear any stale dev-dist SW that can freeze mobile browsers
    void navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      void caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => {});
    }
    setPWAStoreSWStatus('ready');
  } else {
    setPWAStoreSWStatus(navigator.serviceWorker.controller ? 'ready' : 'registering');
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration?.active?.state === 'activated' || navigator.serviceWorker.controller) {
          setPWAStoreSWStatus('ready');
        } else if (registration?.installing) {
          registration.installing.addEventListener('statechange', (ev) => {
            const worker = ev.target as ServiceWorker | null;
            if (worker?.state === 'activated') {
              setPWAStoreSWStatus('ready');
            }
          });
        }
        if (registration) {
          setInterval(() => {
            void registration.update();
          }, 15 * 60 * 1000);
        }
      },
      onRegisterError() {
        // Avoid uncaught service worker registration errors in restricted contexts
      },
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  </AppErrorBoundary>,
);

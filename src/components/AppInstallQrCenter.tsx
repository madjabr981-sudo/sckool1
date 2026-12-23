import {
  AlertTriangle,
  AppWindow,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  MonitorDown,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
  Tablet,
  WifiOff,
} from 'lucide-react';
import QRCode from 'qrcode';
import {useEffect, useMemo, useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall.ts';
import {syncOfflineQueue} from '../lib/api.ts';
import {subscribeOutbox, type OfflineOutboxItem} from '../lib/offlineEngine.ts';
import {usePreferences} from '../lib/preferences.tsx';
import type {Branch} from '../types.ts';
import {Modal} from './Modal.tsx';
import type {ModuleKey} from './OverviewView.tsx';

interface AppInstallQrModalProps {
  open: boolean;
  onClose: () => void;
  branches: Branch[];
  companyName: string;
  scannedEntry?: boolean;
}

type PresetTarget = 'main' | 'portal' | 'exams' | 'ai_assistant' | 'onboard';

const PRESET_TARGETS: Array<{
  key: PresetTarget;
  label: string;
  module?: ModuleKey;
  subtitle: string;
}> = [
  {
    key: 'main',
    label: 'التطبيق الرئيسي الشامل',
    subtitle: 'فتح وتثبيت المنظومة الكاملة للإدارة والمعلمين',
  },
  {
    key: 'portal',
    label: 'بوابة ولي الأمر والطالب',
    module: 'portal',
    subtitle: 'دخول مباشر لمتابعة الأبناء والدرجات والفواتير',
  },
  {
    key: 'exams',
    label: 'قاعة الامتحانات والدرجات',
    module: 'grades',
    subtitle: 'دخول مباشر لقاعات الامتحانات الإلكترونية',
  },
  {
    key: 'ai_assistant',
    label: 'المدرس الخصوصي الذكي',
    module: 'ai_assistant',
    subtitle: 'المساعد التعليمي التفاعلي للطلاب والمعلمين',
  },
  {
    key: 'onboard',
    label: 'تسجيل مدرسة / عميل جديد',
    module: 'platform_owner',
    subtitle: 'بوابة اشتراك وتفعيل مدارس جديدة فوراً',
  },
];

function sanitizeHttpUrl(raw: string, fallback: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

export function OfflineIndicator({onSynced}: {onSynced?: () => void}) {
  const isOnline = useOnlineStatus();
  const [outboxItems, setOutboxItems] = useState<OfflineOutboxItem[]>([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    return subscribeOutbox(setOutboxItems);
  }, []);

  async function handleManualSync() {
    if (!isOnline || syncing) return;
    setSyncing(true);
    try {
      const res = await syncOfflineQueue();
      if (res.syncedCount > 0 && onSynced) {
        onSynced();
      }
    } finally {
      setSyncing(false);
    }
  }

  if (isOnline && outboxItems.length === 0) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-20 lg:bottom-4 start-4 z-50 flex flex-wrap items-center gap-2.5 rounded-lg border px-3.5 py-2 text-xs font-bold text-white shadow-lg print:hidden ${
        !isOnline
          ? 'border-amber-600/40 bg-amber-600'
          : 'border-blue-700/40 bg-[#0b1736]'
      }`}
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>
        {!isOnline
          ? outboxItems.length > 0
            ? `بدون إنترنت — ${outboxItems.length} تغييرات محفوظة محلياً وستُرفع تلقائياً`
            : 'وضع العمل بدون إنترنت — يتم العرض والحفظ محلياً بأمان'
          : `تتوفر ${outboxItems.length} عمليات محلية جاهزة للمزامنة`}
      </span>
      {isOnline && outboxItems.length > 0 && (
        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleManualSync()}
          className="inline-flex items-center gap-1 rounded bg-teal-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-60"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'جاري المزامنة...' : 'مزامنة الآن'}</span>
        </button>
      )}
    </div>
  );
}

export function PWAInstallHeaderButton({onOpenQrModal}: {onOpenQrModal: () => void}) {
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const {activeLanguage} = usePreferences();
  const isRtl = activeLanguage.dir === 'rtl';

  async function handleClick() {
    if (isInstallable && !isInstalled) {
      const accepted = await install();
      if (accepted) return;
    }
    onOpenQrModal();
  }

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex h-9 sm:h-auto items-center gap-1.5 rounded-md border px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-xs ${
          isInstalled
            ? 'border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100'
            : 'border-teal-700 bg-teal-600 text-white hover:bg-teal-700'
        }`}
        title={isRtl ? 'تثبيت التطبيق بشكل مستقل (يفتح بدون متصفح)' : 'Install standalone app'}
        aria-label={isRtl ? 'تنزيل التطبيق' : 'Install app'}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">
          {isInstalled
            ? isRtl
              ? 'يعمل كتطبيق مستقل'
              : 'Installed'
            : isInstallable
              ? isRtl
                ? 'تثبيت مستقل الآن'
                : 'Install Now'
              : isRtl
                ? 'تنزيل التطبيق'
                : 'Install App'}
        </span>
        <span className="sm:hidden text-[11px]">
          {isInstalled ? (isRtl ? 'مثبّت' : 'App') : isRtl ? 'تثبيت' : 'Get'}
        </span>
      </button>
      <button
        type="button"
        onClick={onOpenQrModal}
        className="hidden sm:inline-flex items-center justify-center rounded-md border border-slate-300 bg-white p-2 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 shrink-0"
        title="تثبيت مستقل وباركود للأجهزة المتعددة (QR)"
        aria-label="باركود تنزيل التطبيق"
      >
        <QrCode className="h-4 w-4" />
      </button>
    </div>
  );
}

export function PWAInstallSidebarButton({onOpenQrModal}: {onOpenQrModal: () => void}) {
  const {isInstallable, isInstalled, osLabel} = usePWAInstall();

  return (
    <button
      type="button"
      onClick={onOpenQrModal}
      className="flex w-full items-center justify-between gap-2 rounded-md border border-teal-400/30 bg-teal-500/15 px-3 py-2.5 text-start text-xs font-bold text-teal-200 transition-colors hover:bg-teal-500/25 hover:text-white"
    >
      <span className="flex items-center gap-2 min-w-0">
        <AppWindow className="h-4 w-4 shrink-0 text-teal-300" />
        <span className="truncate">
          {isInstalled
            ? 'مشاركة لأجهزة أخرى (QR)'
            : isInstallable
              ? 'تثبيت مستقل (بدون متصفح)'
              : 'تثبيت التطبيق بشكل مستقل'}
        </span>
      </span>
      <span className="text-[10px] font-normal text-teal-200/80 shrink-0">
        {osLabel.split(' ')[0]}
      </span>
    </button>
  );
}

export function AppInstallQrModal({
  open,
  onClose,
  branches,
  companyName,
  scannedEntry = false,
}: AppInstallQrModalProps) {
  const {
    isInstallable,
    isInstalled,
    swStatus,
    isIOS,
    isAndroid,
    isEdge,
    isInAppBrowser,
    isInIframe,
    deviceType,
    osLabel,
    install,
  } = usePWAInstall();

  const defaultOrigin = useMemo(() => {
    if (typeof window === 'undefined') return 'https://smartschool.app';
    return window.location.origin;
  }, []);

  const isDevPreviewOrigin = useMemo(
    () => /^https:\/\/ais-dev-/i.test(defaultOrigin),
    [defaultOrigin],
  );

  const suggestedSharedOrigin = useMemo(() => {
    if (!isDevPreviewOrigin) return defaultOrigin;
    return defaultOrigin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
  }, [defaultOrigin, isDevPreviewOrigin]);

  const isLocalhost = useMemo(
    () => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(defaultOrigin),
    [defaultOrigin],
  );

  const [baseUrl, setBaseUrl] = useState(() => defaultOrigin);
  const [targetPreset, setTargetPreset] = useState<PresetTarget>('main');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installNotice, setInstallNotice] = useState('');

  useEffect(() => {
    setBaseUrl(defaultOrigin);
  }, [defaultOrigin]);

  const installUrl = useMemo(() => {
    const cleanBase = sanitizeHttpUrl(baseUrl.trim(), defaultOrigin).replace(/\/+$/, '');
    const params = new URLSearchParams();
    params.set('install', '1');
    const chosen = PRESET_TARGETS.find((p) => p.key === targetPreset);
    if (chosen?.module) {
      params.set('module', chosen.module);
    }
    if (branchFilter !== 'all') {
      params.set('branch', branchFilter);
    }
    return `${cleanBase}/?${params.toString()}`;
  }, [baseUrl, defaultOrigin, targetPreset, branchFilter]);

  // Same-session top-level install URL so Chrome keeps the active Google sign-in (avoids 403)
  const sameBrowserInstallUrl = useMemo(() => {
    const cleanCurrent = defaultOrigin.replace(/\/+$/, '');
    const params = new URLSearchParams();
    params.set('install', '1');
    params.set('autoinstall', '1');
    const chosen = PRESET_TARGETS.find((p) => p.key === targetPreset);
    if (chosen?.module) {
      params.set('module', chosen.module);
    }
    if (branchFilter !== 'all') {
      params.set('branch', branchFilter);
    }
    return `${cleanCurrent}/?${params.toString()}`;
  }, [defaultOrigin, targetPreset, branchFilter]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void QRCode.toDataURL(installUrl, {
      width: 340,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0b1736',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [installUrl, open]);

  async function handleDirectNativeInstall() {
    setInstallNotice('');
    if (!isInstallable) {
      if (isIOS) {
        setInstallNotice(
          'على آيفون وآيباد: اضغط زر المشاركة (↑) في Safari ثم «إضافة إلى الصفحة الرئيسية» ليفتح كتطبيق مستقل بدون متصفح.',
        );
      } else if (isAndroid) {
        setInstallNotice(
          'في Chrome على أندرويد: اضغط قائمة الثلاث نقاط (⋮) بالأعلى ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» ليُحمَّل ويفتح كتطبيق مستقل.',
        );
      } else if (isEdge) {
        setInstallNotice(
          'في Microsoft Edge: اضغط أيقونة التثبيت في شريط العنوان أو قائمة (⋯) ← «التطبيقات» (Apps) ← «تثبيت هذا الموقع كتطبيق» ليفتح بدون متصفح.',
        );
      } else {
        setInstallNotice(
          'في Chrome على الكمبيوتر: اضغط أيقونة التثبيت يمين شريط العنوان، أو افتح قائمة (⋮) بالأعلى ← «إرسال وحفظ ومشاركة» ← «تثبيت الصفحة كتطبيق...» ليُحمَّل على سطح المكتب ويفتح بدون متصفح.',
        );
      }
      return;
    }
    setInstalling(true);
    try {
      const accepted = await install();
      if (accepted) {
        setInstallNotice(
          'تم تثبيت التطبيق بنجاح كبرنامج مستقل! يمكنك الآن فتحه مباشرة من سطح المكتب أو الشاشة الرئيسية بدون متصفح.',
        );
      } else {
        setInstallNotice('تم إلغاء التثبيت — يمكنك الضغط على الزر مجدداً في أي وقت.');
      }
    } finally {
      setInstalling(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(installUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setInstallNotice(`الرابط المباشر: ${installUrl}`);
    }
  }

  async function handleShareLink() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${companyName} — SMART SCHOOL AI`,
          text: 'ثبّت تطبيق المنظومة التعليمية الذكية بشكل مستقل:',
          url: installUrl,
        });
        return;
      } catch {
        // fallback copy
      }
    }
    await handleCopyLink();
  }

  function handleDownloadQrPng() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `smart-school-install-qr-${targetPreset}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const activePresetInfo = PRESET_TARGETS.find((p) => p.key === targetPreset) ?? PRESET_TARGETS[0];
  const isUsingDevUrl = /^https:\/\/ais-dev-/i.test(baseUrl);

  return (
    <Modal
      open={open}
      title="تثبيت التطبيق بشكل مستقل (يفتح مباشرة بدون متصفح)"
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {/* Standalone App Installation Banner */}
        <div
          className={`rounded-lg border p-4 ${
            isInstalled
              ? 'border-teal-200 bg-teal-50/70'
              : 'border-blue-200 bg-gradient-to-l from-[#0b1736] to-blue-900 text-white'
          }`}
        >
          <div className="space-y-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <MonitorDown
                  className={`h-4 w-4 shrink-0 ${isInstalled ? 'text-teal-700' : 'text-teal-300'}`}
                />
                <h3
                  className={`text-sm font-bold ${isInstalled ? 'text-teal-900' : 'text-white'}`}
                >
                  {isInstalled
                    ? 'التطبيق يعمل الآن بنافذة مستقلة تماماً بدون متصفح'
                    : isInstallable
                      ? 'جاهز للتثبيت المباشر الآن — ينزل كبرنامج مستقل بدون متصفح'
                      : swStatus === 'registering' && !isInIframe
                        ? 'جاري تجهيز محرّك التثبيت المباشر على جهازك...'
                        : scannedEntry
                          ? 'تثبيت التطبيق المستقل على جهازك (بدون شريط متصفح)'
                          : 'التثبيت المباشر كبرنامج مستقل على الكمبيوتر والجوال'}
                </h3>
              </div>
              <p className={isInstalled ? 'text-teal-800' : 'text-blue-100/90'}>
                جهازك الحالي: <strong>{osLabel}</strong> (تنسيق{' '}
                {deviceType === 'mobile'
                  ? 'الجوال'
                  : deviceType === 'tablet'
                    ? 'التابلت'
                    : 'الكمبيوتر'}
                ){' · '}
                {isInstalled
                  ? 'يمكنك مسح الباركود أدناه لتثبيت التطبيق على أجهزة أخرى.'
                  : isInAppBrowser
                    ? 'افتح الرابط في Chrome أو Safari لتثبيت التطبيق بشكل مستقل.'
                    : isInIframe
                      ? 'افتح النافذة المستقلة بنفس هذا المتصفح لتفعيل التثبيت الفوري كبرنامج مستقل على سطح المكتب أو الجوال بدون متصفح.'
                      : isInstallable
                        ? 'اضغط الزر بالأسفل الآن لتثبيت التطبيق على جهازك بأيقونة مستقلة يفتح بدون متصفح.'
                        : 'ثبّت التطبيق كتطبيق مستقل عبر المتصفح ليظهر بأيقونة خاصة على جهازك ويفتح بدون شريط متصفح.'}
              </p>
            </div>

            {!isInstalled && (
              <div className="flex flex-wrap items-center gap-2">
                {isInstallable ? (
                  <button
                    type="button"
                    disabled={installing}
                    onClick={() => void handleDirectNativeInstall()}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm hover:bg-teal-300 disabled:opacity-60 whitespace-nowrap"
                  >
                    <AppWindow className="h-4 w-4 shrink-0" />
                    <span>
                      {installing
                        ? 'جاري التثبيت المستقل...'
                        : 'تنزيل وتثبيت التطبيق المستقل الآن'}
                    </span>
                  </button>
                ) : isInIframe ? (
                  <a
                    href={sameBrowserInstallUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm hover:bg-teal-300 whitespace-nowrap"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" />
                    <span>
                      {isIOS
                        ? 'فتح في Safari للتثبيت على الشاشة الرئيسية'
                        : 'فتح نافذة التثبيت المستقل (بنفس المتصفح)'}
                    </span>
                  </a>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDirectNativeInstall()}
                      className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm hover:bg-teal-300 whitespace-nowrap"
                    >
                      <AppWindow className="h-4 w-4 shrink-0" />
                      <span>
                        {isIOS
                          ? 'خطوات التثبيت المستقل لآيفون وآيباد'
                          : 'تثبيت التطبيق المستقل الآن'}
                      </span>
                    </button>
                    {!isIOS && (
                      <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>تحديث وتفعيل زر التثبيت</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {!isInstalled && !isInIframe && !isInstallable && !isIOS && (
              <div className="rounded-md border border-white/20 bg-white/10 px-3 py-2.5 text-[11px] leading-relaxed text-blue-50">
                <p className="font-bold text-teal-300">
                  التثبيت السريع من المتصفح (يفتح كبرنامج مستقل بدون تبويبات أو شريط عنوان):
                </p>
                <p>
                  {isAndroid
                    ? 'اضغط قائمة Chrome (⋮) بالأعلى ← «تثبيت التطبيق» (Install app) وسينزل مباشرة بين تطبيقات هاتفك.'
                    : isEdge
                      ? 'اضغط أيقونة التثبيت في شريط العنوان أو قائمة (⋯) ← «التطبيقات» ← «تثبيت هذا الموقع كتطبيق»، وسينزل فوراً بأيقونة مستقلة على سطح المكتب.'
                      : 'اضغط قائمة Chrome (⋮) بالأعلى ← «إرسال وحفظ ومشاركة» ← «تثبيت الصفحة كتطبيق...» (Install page as app)، وسينزل فوراً بأيقونة مستقلة على سطح المكتب وقائمة ابدأ.'}
                </p>
              </div>
            )}

            {installNotice && (
              <p
                className={`rounded-md border px-3 py-2 font-semibold ${
                  isInstalled
                    ? 'border-teal-300 bg-white text-teal-900'
                    : 'border-white/25 bg-white/10 text-white'
                }`}
              >
                {installNotice}
              </p>
            )}
          </div>
        </div>

        {/* Direct Top-Level Install & Published URL Guidance (Prevents 404 on unpublished ais-pre) */}
        {isDevPreviewOrigin && (
          <div className="rounded-lg border border-amber-300 bg-amber-50/90 p-3.5 text-slate-900">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div className="space-y-1 leading-relaxed">
                  <p className="font-bold text-amber-950">
                    تنبيه مهم لفتح التطبيق على الموبايل عبر الباركود:
                  </p>
                  <p className="text-[11px] text-amber-900">
                    رابط المعاينة الحالي (<strong>ais-dev</strong>) يطلب تسجيل دخول المالك فقط وقد لا
                    يفتح على هاتف آخر. لمسح الباركود وفتحه مباشرة على أي جوال، استخدم{' '}
                    <strong>رابط المشاركة المنشور (ais-pre)</strong> بعد الضغط على{' '}
                    <strong>Publish / Share</strong>.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isUsingDevUrl ? (
                  <button
                    type="button"
                    onClick={() => setBaseUrl(suggestedSharedOrigin)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                    title="استخدم هذا الخيار لمسح الباركود من الجوال بعد الضغط على Publish / Share"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>تحويل الباركود لرابط الموبايل (Share)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBaseUrl(defaultOrigin)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-blue-300 bg-white px-3 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-50 whitespace-nowrap"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>العودة لرابط المعاينة النشط</span>
                  </button>
                )}
                <a
                  href={sameBrowserInstallUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-blue-300 bg-white px-3 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-50 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>فتح بنافذة مستقلة</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {isLocalhost && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
            <strong>ملاحظة الشبكة:</strong> أنت تتصفح من عنوان محلي ({defaultOrigin}). لمسح
            الباركود من هواتف أخرى، ضع الرابط العام أو عنوان IP الشبكة في الخانة أدناه.
          </div>
        )}

        {/* Main Split: QR Preview + Target Config */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* QR Box */}
          <div className="flex flex-col items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-center md:col-span-5">
            <div className="w-full space-y-1">
              <p className="font-bold text-slate-900">{activePresetInfo.label}</p>
              <p className="text-[11px] text-slate-500">{activePresetInfo.subtitle}</p>
            </div>

            <div className="my-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="باركود تثبيت تطبيق SMART SCHOOL AI"
                  className="h-44 w-44 sm:h-52 sm:w-52 object-contain"
                />
              ) : (
                <div className="flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center text-slate-400">
                  جاري توليد الباركود...
                </div>
              )}
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadQrPng}
                disabled={!qrDataUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تحميل الباركود</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>طباعة ملصق</span>
              </button>
            </div>
          </div>

          {/* Configuration + Multi-device Instructions */}
          <div className="space-y-3 md:col-span-7">
            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  وجهة الفتح التلقائي للتطبيق المستقل / مسح الباركود
                </label>
                <select
                  value={targetPreset}
                  onChange={(e) => setTargetPreset(e.target.value as PresetTarget)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-900"
                >
                  {PRESET_TARGETS.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    تخصيص المدرسة / الفرع
                  </label>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-800"
                  >
                    <option value="all">كل المدارس والفروع</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    نطاق رابط الخادم (URL)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 font-mono-nums text-left text-[11px] text-slate-800"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={installUrl}
                  aria-label="الرابط المباشر للتثبيت"
                  className="min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-nums text-left text-[11px] text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-teal-700" />
                      <span className="text-teal-700">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareLink()}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-800 hover:bg-blue-100"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>مشاركة</span>
                </button>
              </div>
            </div>

            {/* Platform-by-platform standalone app guide */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div
                className={`rounded-md border p-3 ${
                  isAndroid ? 'border-teal-400 bg-teal-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Smartphone className="h-3.5 w-3.5 text-teal-700" />
                  <span>أندرويد (Android)</span>
                </div>
                <p className="mt-1 leading-relaxed text-[11px] text-slate-600">
                  افتح رابط المشاركة في Chrome واضغط{' '}
                  <strong>«تثبيت التطبيق المستقل»</strong> ليفتح بأيقونته بدون شريط متصفح.
                </p>
              </div>

              <div
                className={`rounded-md border p-3 ${
                  isIOS ? 'border-blue-400 bg-blue-50/50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Tablet className="h-3.5 w-3.5 text-blue-700" />
                  <span>آيفون وآيباد (iOS)</span>
                </div>
                <p className="mt-1 leading-relaxed text-[11px] text-slate-600">
                  افتح رابط المشاركة في Safari، اضغط <strong>(↑)</strong> ثم{' '}
                  <strong>«إضافة إلى الصفحة الرئيسية»</strong> ليفتح كتطبيق مستقل تماماً.
                </p>
              </div>

              <div
                className={`rounded-md border p-3 ${
                  !isIOS && !isAndroid ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Laptop className="h-3.5 w-3.5 text-indigo-700" />
                  <span>الكمبيوتر (Win / Mac)</span>
                </div>
                <p className="mt-1 leading-relaxed text-[11px] text-slate-600">
                  من نفس متصفح Chrome افتح الزر أعلاه ثم اختر <strong>«تثبيت التطبيق»</strong>؛
                  ينزل كبرنامج على سطح المكتب يفتح بدون متصفح.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

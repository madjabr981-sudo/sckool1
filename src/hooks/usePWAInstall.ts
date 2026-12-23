import {useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export type DeviceFormFactor = 'mobile' | 'tablet' | 'desktop';
export type ServiceWorkerStatus = 'idle' | 'registering' | 'ready' | 'unsupported' | 'iframe';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  swStatus: ServiceWorkerStatus;
}

const pwaStore: PWAStoreState = {
  deferredPrompt: null,
  isInstalled: false,
  swStatus: 'idle',
};

const storeListeners = new Set<() => void>();
let listenersInitialized = false;

function notifyStore() {
  for (const listener of storeListeners) {
    listener();
  }
}

function checkInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

export function setPWAStoreSWStatus(status: ServiceWorkerStatus) {
  if (pwaStore.swStatus !== status) {
    pwaStore.swStatus = status;
    notifyStore();
  }
}

export function initPWAInstallListeners() {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;

  pwaStore.isInstalled = checkIsStandalone();

  if (checkInIframe()) {
    pwaStore.swStatus = 'iframe';
  } else if (!('serviceWorker' in navigator)) {
    pwaStore.swStatus = 'unsupported';
  } else {
    pwaStore.swStatus = navigator.serviceWorker.controller ? 'ready' : 'registering';
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      pwaStore.swStatus = 'ready';
      notifyStore();
    });
    void navigator.serviceWorker.ready
      .then((reg) => {
        if (reg.active?.state === 'activated' || navigator.serviceWorker.controller) {
          pwaStore.swStatus = 'ready';
          notifyStore();
        }
      })
      .catch(() => {
        // ignore SW errors
      });
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    pwaStore.deferredPrompt = e as BeforeInstallPromptEvent;
    notifyStore();
  });

  window.addEventListener('appinstalled', () => {
    pwaStore.isInstalled = true;
    pwaStore.deferredPrompt = null;
    notifyStore();
  });

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onDisplayModeChange = (ev: MediaQueryListEvent) => {
      pwaStore.isInstalled = ev.matches || checkIsStandalone();
      notifyStore();
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onDisplayModeChange);
    }
  }
}

function detectDeviceInfo(): {
  deviceType: DeviceFormFactor;
  osLabel: string;
  isIOS: boolean;
  isAndroid: boolean;
  isEdge: boolean;
  isInAppBrowser: boolean;
  isInIframe: boolean;
  isAutoInstallMode: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      deviceType: 'desktop',
      osLabel: 'جهاز كمبيوتر',
      isIOS: false,
      isAndroid: false,
      isEdge: false,
      isInAppBrowser: false,
      isInIframe: false,
      isAutoInstallMode: false,
    };
  }
  const ua = window.navigator.userAgent.toLowerCase();
  const width = window.innerWidth;
  const isTouchCapable = 'ontouchend' in document || (navigator.maxTouchPoints ?? 0) > 0;
  const isIPad = /ipad/.test(ua) || (ua.includes('mac') && 'ontouchend' in document);
  const isIOSDevice = /iphone|ipod/.test(ua) || isIPad;
  const isAndroidDevice = /android/.test(ua);
  const isEdge = /edg\//.test(ua);
  const inApp = /fban|fbav|instagram|whatsapp|telegram|snapchat|line|micromessenger|wv\)/.test(ua);
  const isAutoInstallMode = new URLSearchParams(window.location.search).get('autoinstall') === '1';

  let deviceType: DeviceFormFactor = 'desktop';
  if (isIOSDevice) {
    deviceType = isIPad ? 'tablet' : 'mobile';
  } else if (isAndroidDevice) {
    deviceType = /mobile/.test(ua) && width < 768 ? 'mobile' : 'tablet';
  } else if (isTouchCapable && width < 640) {
    deviceType = 'mobile';
  } else if (isTouchCapable && width < 1024) {
    deviceType = 'tablet';
  } else {
    deviceType = 'desktop';
  }

  let osLabel = 'كمبيوتر (Windows / Mac)';
  if (isIPad) osLabel = 'آيباد (iPadOS)';
  else if (isIOSDevice) osLabel = 'آيفون (iOS)';
  else if (isAndroidDevice && deviceType === 'tablet') osLabel = 'تابلت أندرويد';
  else if (isAndroidDevice) osLabel = 'هاتف أندرويد';
  else if (ua.includes('mac')) osLabel = 'كمبيوتر Mac';
  else if (ua.includes('win')) osLabel = 'كمبيوتر Windows';
  else if (ua.includes('linux')) osLabel = 'كمبيوتر Linux';

  return {
    deviceType,
    osLabel,
    isIOS: isIOSDevice,
    isAndroid: isAndroidDevice,
    isEdge,
    isInAppBrowser: inApp,
    isInIframe: checkInIframe(),
    isAutoInstallMode,
  };
}

export function usePWAInstall() {
  initPWAInstallListeners();

  const [, setTick] = useState(0);
  const [deviceInfo, setDeviceInfo] = useState(() => detectDeviceInfo());

  useEffect(() => {
    const onStoreChange = () => setTick((t) => t + 1);
    storeListeners.add(onStoreChange);

    pwaStore.isInstalled = checkIsStandalone();
    setDeviceInfo(detectDeviceInfo());

    const handleResize = () => {
      setDeviceInfo(detectDeviceInfo());
    };

    window.addEventListener('resize', handleResize);
    return () => {
      storeListeners.delete(onStoreChange);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const install = async () => {
    if (!pwaStore.deferredPrompt) return false;
    await pwaStore.deferredPrompt.prompt();
    const {outcome} = await pwaStore.deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      pwaStore.isInstalled = true;
      pwaStore.deferredPrompt = null;
      notifyStore();
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!pwaStore.deferredPrompt,
    isInstalled: pwaStore.isInstalled,
    swStatus: pwaStore.swStatus,
    isIOS: deviceInfo.isIOS,
    isAndroid: deviceInfo.isAndroid,
    isEdge: deviceInfo.isEdge,
    isInAppBrowser: deviceInfo.isInAppBrowser,
    isInIframe: deviceInfo.isInIframe,
    isAutoInstallMode: deviceInfo.isAutoInstallMode,
    deviceType: deviceInfo.deviceType,
    osLabel: deviceInfo.osLabel,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

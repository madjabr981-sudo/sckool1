import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {setGlobalCurrencyRuntime} from './api.ts';
import {BUILTIN_LANGUAGES, TRANSLATION_KEYS, type LanguagePack} from './i18n.ts';

export type ThemeId =
  | 'royal_navy'
  | 'emerald_academy'
  | 'slate_graphite'
  | 'amber_heritage'
  | 'crimson_scholar'
  | 'ocean_cyan';

export interface ThemePreset {
  id: ThemeId;
  nameAr: string;
  nameEn: string;
  isDark: boolean;
  canvasBg: string;
  surfaceBg: string;
  surfaceMutedBg: string;
  borderColor: string;
  textColor: string;
  textMutedColor: string;
  sidebarBg: string;
  sidebarDeepBg: string;
  accentHex: string;
  accentHoverHex: string;
  accentSoftBg: string;
  previewSwatches: [string, string, string];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'royal_navy',
    nameAr: 'الأزرق الملكي المؤسسي',
    nameEn: 'Royal Institutional Navy',
    isDark: false,
    canvasBg: '#f3f6fb',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#f8fafc',
    borderColor: '#e2e8f0',
    textColor: '#0f172a',
    textMutedColor: '#64748b',
    sidebarBg: '#0b1736',
    sidebarDeepBg: '#071028',
    accentHex: '#1d4ed8',
    accentHoverHex: '#1e40af',
    accentSoftBg: '#eff6ff',
    previewSwatches: ['#0b1736', '#1d4ed8', '#f3f6fb'],
  },
  {
    id: 'emerald_academy',
    nameAr: 'الزمردي الأكاديمي',
    nameEn: 'Emerald Academy',
    isDark: false,
    canvasBg: '#f2f7f5',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#f4faf7',
    borderColor: '#d7e7e0',
    textColor: '#0f172a',
    textMutedColor: '#475569',
    sidebarBg: '#062c24',
    sidebarDeepBg: '#041f19',
    accentHex: '#0f766e',
    accentHoverHex: '#115e59',
    accentSoftBg: '#f0fdfa',
    previewSwatches: ['#062c24', '#0f766e', '#f2f7f5'],
  },
  {
    id: 'slate_graphite',
    nameAr: 'الداكن الليلي (Dark Mode)',
    nameEn: 'Dark Graphite',
    isDark: true,
    canvasBg: '#090d16',
    surfaceBg: '#111827',
    surfaceMutedBg: '#1e293b',
    borderColor: '#1f2937',
    textColor: '#f1f5f9',
    textMutedColor: '#94a3b8',
    sidebarBg: '#050811',
    sidebarDeepBg: '#03050a',
    accentHex: '#3b82f6',
    accentHoverHex: '#2563eb',
    accentSoftBg: '#172554',
    previewSwatches: ['#090d16', '#3b82f6', '#111827'],
  },
  {
    id: 'amber_heritage',
    nameAr: 'الكلاسيكي الدافئ والبرونز',
    nameEn: 'Warm Heritage & Bronze',
    isDark: false,
    canvasBg: '#f8f6f2',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#faf8f4',
    borderColor: '#e7e0d6',
    textColor: '#1c1917',
    textMutedColor: '#57534e',
    sidebarBg: '#1e1b2e',
    sidebarDeepBg: '#141220',
    accentHex: '#b45309',
    accentHoverHex: '#92400e',
    accentSoftBg: '#fffbeb',
    previewSwatches: ['#1e1b2e', '#b45309', '#f8f6f2'],
  },
  {
    id: 'crimson_scholar',
    nameAr: 'العنابي الجامعي',
    nameEn: 'Crimson Scholar',
    isDark: false,
    canvasBg: '#f9f5f6',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#fdf7f8',
    borderColor: '#eddce0',
    textColor: '#18181b',
    textMutedColor: '#52525b',
    sidebarBg: '#2a0f18',
    sidebarDeepBg: '#1b090f',
    accentHex: '#be123c',
    accentHoverHex: '#9f1239',
    accentSoftBg: '#fff1f2',
    previewSwatches: ['#2a0f18', '#be123c', '#f9f5f6'],
  },
  {
    id: 'ocean_cyan',
    nameAr: 'المحيط السماوي الحديث',
    nameEn: 'Modern Ocean Sky',
    isDark: false,
    canvasBg: '#f0f7fb',
    surfaceBg: '#ffffff',
    surfaceMutedBg: '#f5fafe',
    borderColor: '#d5e6f1',
    textColor: '#0f172a',
    textMutedColor: '#475569',
    sidebarBg: '#082f49',
    sidebarDeepBg: '#052033',
    accentHex: '#0284c7',
    accentHoverHex: '#0369a1',
    accentSoftBg: '#f0f9ff',
    previewSwatches: ['#082f49', '#0284c7', '#f0f7fb'],
  },
];

export interface CurrencyConfig {
  code: string;
  symbol: string;
  nameAr: string;
  nameEn: string;
  region?: string;
  /** Exchange rate relative to base SAR-equivalent unit (1 = no conversion) */
  rateFromBase: number;
  decimals: number;
  isCustom?: boolean;
}

export const BUILTIN_CURRENCIES: CurrencyConfig[] = [
  {code: 'SAR', symbol: 'ر.س', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', region: 'السعودية', rateFromBase: 1, decimals: 0},
  {code: 'IQD', symbol: 'د.ع', nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar', region: 'العراق', rateFromBase: 350, decimals: 0},
  {code: 'USD', symbol: '$', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', region: 'USA / Global', rateFromBase: 0.27, decimals: 2},
  {code: 'EUR', symbol: '€', nameAr: 'يورو أوروبي', nameEn: 'Euro', region: 'Europe', rateFromBase: 0.25, decimals: 2},
  {code: 'GBP', symbol: '£', nameAr: 'جنيه إسترليني', nameEn: 'British Pound', region: 'UK', rateFromBase: 0.21, decimals: 2},
  {code: 'AED', symbol: 'د.إ', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', region: 'الإمارات', rateFromBase: 0.98, decimals: 2},
  {code: 'KWD', symbol: 'د.ك', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar', region: 'الكويت', rateFromBase: 0.082, decimals: 3},
  {code: 'QAR', symbol: 'ر.ق', nameAr: 'ريال قطري', nameEn: 'Qatari Riyal', region: 'قطر', rateFromBase: 0.97, decimals: 2},
  {code: 'BHD', symbol: 'د.ب', nameAr: 'دينار بحريني', nameEn: 'Bahraini Dinar', region: 'البحرين', rateFromBase: 0.1, decimals: 3},
  {code: 'OMR', symbol: 'ر.ع', nameAr: 'ريال عُماني', nameEn: 'Omani Rial', region: 'عُمان', rateFromBase: 0.103, decimals: 3},
  {code: 'JOD', symbol: 'د.أ', nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar', region: 'الأردن', rateFromBase: 0.19, decimals: 2},
  {code: 'EGP', symbol: 'ج.م', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound', region: 'مصر', rateFromBase: 13.2, decimals: 0},
  {code: 'TRY', symbol: '₺', nameAr: 'ليرة تركية', nameEn: 'Turkish Lira', region: 'تركيا', rateFromBase: 9.3, decimals: 2},
  {code: 'LBP', symbol: 'ل.ل', nameAr: 'ليرة لبنانية', nameEn: 'Lebanese Pound', region: 'لبنان', rateFromBase: 23800, decimals: 0},
  {code: 'SYP', symbol: 'ل.س', nameAr: 'ليرة سورية', nameEn: 'Syrian Pound', region: 'سوريا', rateFromBase: 3450, decimals: 0},
  {code: 'MAD', symbol: 'د.م', nameAr: 'درهم مغربي', nameEn: 'Moroccan Dirham', region: 'المغرب', rateFromBase: 2.66, decimals: 2},
  {code: 'TND', symbol: 'د.ت', nameAr: 'دينار تونسي', nameEn: 'Tunisian Dinar', region: 'تونس', rateFromBase: 0.83, decimals: 3},
  {code: 'DZD', symbol: 'د.ج', nameAr: 'دينار جزائري', nameEn: 'Algerian Dinar', region: 'الجزائر', rateFromBase: 35.8, decimals: 0},
  {code: 'LYD', symbol: 'د.ل', nameAr: 'دينار ليبي', nameEn: 'Libyan Dinar', region: 'ليبيا', rateFromBase: 1.29, decimals: 2},
  {code: 'YER', symbol: 'ر.ي', nameAr: 'ريال يمني', nameEn: 'Yemeni Rial', region: 'اليمن', rateFromBase: 66.5, decimals: 0},
  {code: 'SDG', symbol: 'ج.س', nameAr: 'جنيه سوداني', nameEn: 'Sudanese Pound', region: 'السودان', rateFromBase: 160, decimals: 0},
  {code: 'CAD', symbol: 'C$', nameAr: 'دولار كندي', nameEn: 'Canadian Dollar', region: 'Canada', rateFromBase: 0.37, decimals: 2},
  {code: 'CHF', symbol: 'CHF', nameAr: 'فرنك سويسري', nameEn: 'Swiss Franc', region: 'Switzerland', rateFromBase: 0.24, decimals: 2},
  {code: 'JPY', symbol: '¥', nameAr: 'ين ياباني', nameEn: 'Japanese Yen', region: 'Japan', rateFromBase: 41, decimals: 0},
  {code: 'CNY', symbol: '¥', nameAr: 'يوان صيني', nameEn: 'Chinese Yuan', region: 'China', rateFromBase: 1.94, decimals: 2},
  {code: 'INR', symbol: '₹', nameAr: 'روبية هندية', nameEn: 'Indian Rupee', region: 'India', rateFromBase: 22.6, decimals: 2},
  {code: 'MYR', symbol: 'RM', nameAr: 'رينغيت ماليزي', nameEn: 'Malaysian Ringgit', region: 'Malaysia', rateFromBase: 1.19, decimals: 2},
  {code: 'IDR', symbol: 'Rp', nameAr: 'روبية إندونيسية', nameEn: 'Indonesian Rupiah', region: 'Indonesia', rateFromBase: 4250, decimals: 0},
];

const PREFS_STORAGE_KEY = 'smart_school_user_prefs_v2';
const CUSTOM_CURRENCIES_STORAGE_KEY = 'smart_school_custom_currencies_v1';
const CUSTOM_LANGUAGES_STORAGE_KEY = 'smart_school_custom_languages_v1';

interface StoredPrefs {
  themeId: ThemeId;
  customAccentHex: string | null;
  langCode: string;
  currencyCode: string;
  convertAmounts: boolean;
}

function readStoredPrefs(): StoredPrefs {
  if (typeof window === 'undefined') {
    return {
      themeId: 'royal_navy',
      customAccentHex: null,
      langCode: 'ar',
      currencyCode: 'SAR',
      convertAmounts: false,
    };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<StoredPrefs>;
      return {
        themeId: THEME_PRESETS.some((t) => t.id === p.themeId) ? (p.themeId as ThemeId) : 'royal_navy',
        customAccentHex: typeof p.customAccentHex === 'string' ? p.customAccentHex : null,
        langCode: typeof p.langCode === 'string' && p.langCode ? p.langCode : 'ar',
        currencyCode: typeof p.currencyCode === 'string' && p.currencyCode ? p.currencyCode : 'SAR',
        convertAmounts: Boolean(p.convertAmounts),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    themeId: 'royal_navy',
    customAccentHex: null,
    langCode: 'ar',
    currencyCode: 'SAR',
    convertAmounts: false,
  };
}

function readCustomCurrencies(): CurrencyConfig[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CURRENCIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CurrencyConfig[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readCustomLanguages(): LanguagePack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_LANGUAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LanguagePack[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface PrefToast {
  message: string;
  tone: 'info' | 'success';
}

interface PreferencesContextValue {
  theme: ThemePreset;
  themeId: ThemeId;
  customAccentHex: string | null;
  setThemeId: (id: ThemeId) => void;
  setCustomAccentHex: (hex: string | null) => void;
  languages: LanguagePack[];
  activeLanguage: LanguagePack;
  setLanguage: (code: string) => void;
  addCustomLanguage: (pack: Omit<LanguagePack, 'isCustom'>) => void;
  deleteCustomLanguage: (code: string) => void;
  t: (key: string, fallback?: string) => string;
  currencies: CurrencyConfig[];
  activeCurrency: CurrencyConfig;
  currencyVersion: number;
  convertAmounts: boolean;
  setConvertAmounts: (v: boolean) => void;
  setCurrencyCode: (code: string) => void;
  syncCurrencySymbolFromSettings: (symbol?: string) => void;
  addCustomCurrency: (c: Omit<CurrencyConfig, 'isCustom'>) => void;
  updateCurrencyRate: (code: string, rateFromBase: number, decimals?: number) => void;
  deleteCustomCurrency: (code: string) => void;
  toast: PrefToast | null;
  showToast: (message: string, tone?: 'info' | 'success') => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({children}: {children: ReactNode}) {
  const initial = useMemo(() => readStoredPrefs(), []);
  const [themeId, setThemeIdState] = useState<ThemeId>(initial.themeId);
  const [customAccentHex, setCustomAccentHexState] = useState<string | null>(initial.customAccentHex);
  const [langCode, setLangCodeState] = useState<string>(initial.langCode);
  const [currencyCode, setCurrencyCodeState] = useState<string>(initial.currencyCode);
  const [convertAmounts, setConvertAmountsState] = useState<boolean>(initial.convertAmounts);
  const [currencyVersion, setCurrencyVersion] = useState<number>(0);
  const [toast, setToast] = useState<PrefToast | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [customCurrencies, setCustomCurrencies] = useState<CurrencyConfig[]>(() =>
    readCustomCurrencies(),
  );
  const [customLanguages, setCustomLanguages] = useState<LanguagePack[]>(() =>
    readCustomLanguages(),
  );

  const showToast = useCallback((message: string, tone: 'info' | 'success' = 'success') => {
    setToast({message, tone});
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const currencies = useMemo(() => {
    const map = new Map<string, CurrencyConfig>();
    for (const c of BUILTIN_CURRENCIES) map.set(c.code, c);
    for (const c of customCurrencies) {
      const existing = map.get(c.code);
      map.set(c.code, existing ? {...existing, ...c, isCustom: true} : {...c, isCustom: true});
    }
    return Array.from(map.values());
  }, [customCurrencies]);

  const languages = useMemo(() => {
    const map = new Map<string, LanguagePack>();
    for (const l of BUILTIN_LANGUAGES) map.set(l.code, l);
    for (const l of customLanguages) map.set(l.code, {...l, isCustom: true});
    return Array.from(map.values());
  }, [customLanguages]);

  const activeTheme = useMemo(
    () => THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0],
    [themeId],
  );

  const activeLanguage = useMemo(
    () => languages.find((l) => l.code === langCode) ?? BUILTIN_LANGUAGES[0],
    [languages, langCode],
  );

  const activeCurrency = useMemo(
    () => currencies.find((c) => c.code === currencyCode) ?? BUILTIN_CURRENCIES[0],
    [currencies, currencyCode],
  );

  // Persist user preferences
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          themeId,
          customAccentHex,
          langCode,
          currencyCode,
          convertAmounts,
        }),
      );
    } catch {
      // ignore storage errors
    }
  }, [themeId, customAccentHex, langCode, currencyCode, convertAmounts]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_CURRENCIES_STORAGE_KEY, JSON.stringify(customCurrencies));
    } catch {
      // ignore
    }
  }, [customCurrencies]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CUSTOM_LANGUAGES_STORAGE_KEY, JSON.stringify(customLanguages));
    } catch {
      // ignore
    }
  }, [customLanguages]);

  // Apply CSS variables & dark class & dir/lang to documentElement
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.lang = activeLanguage.code;
    root.dir = activeLanguage.dir;
    root.dataset.theme = activeTheme.id;
    root.dataset.dir = activeLanguage.dir;
    if (activeTheme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const effectiveAccent = customAccentHex || activeTheme.accentHex;
    root.style.setProperty('--surface-canvas', activeTheme.canvasBg);
    root.style.setProperty('--surface-card', activeTheme.surfaceBg);
    root.style.setProperty('--surface-muted', activeTheme.surfaceMutedBg);
    root.style.setProperty('--surface-border', activeTheme.borderColor);
    root.style.setProperty('--text-primary', activeTheme.textColor);
    root.style.setProperty('--text-muted', activeTheme.textMutedColor);
    root.style.setProperty('--surface-navy', activeTheme.sidebarBg);
    root.style.setProperty('--surface-navy-deep', activeTheme.sidebarDeepBg);
    root.style.setProperty('--accent-primary', effectiveAccent);
    root.style.setProperty('--accent-hover', customAccentHex ? effectiveAccent : activeTheme.accentHoverHex);
    root.style.setProperty('--accent-soft', activeTheme.accentSoftBg);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeTheme.sidebarBg);
    }
  }, [activeTheme, customAccentHex, activeLanguage]);

  // Keep global currency runtime synced synchronously so formatCurrency() updates everywhere immediately
  setGlobalCurrencyRuntime({
    symbol: activeCurrency.symbol,
    code: activeCurrency.code,
    rateFromBase: convertAmounts ? activeCurrency.rateFromBase : 1,
    decimals: convertAmounts ? activeCurrency.decimals : 0,
  });

  useEffect(() => {
    setCurrencyVersion((v) => v + 1);
  }, [activeCurrency, convertAmounts]);

  const fallbackArabic = useMemo(
    () => Object.fromEntries(TRANSLATION_KEYS.map((k) => [k.key, k.defaultAr])),
    [],
  );

  const t = useCallback(
    (key: string, fallback?: string) => {
      return activeLanguage.translations[key] ?? fallback ?? fallbackArabic[key] ?? key;
    },
    [activeLanguage, fallbackArabic],
  );

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id);
  }, []);

  const setCustomAccentHex = useCallback((hex: string | null) => {
    setCustomAccentHexState(hex);
  }, []);

  const setLanguage = useCallback(
    (code: string) => {
      setLangCodeState(code);
      const found = languages.find((l) => l.code === code);
      if (found) {
        const prefix = found.translations['loc.toast.lang_changed'] ?? 'تم تغيير لغة التطبيق إلى';
        showToast(`${prefix} ${found.nativeName} (${found.dir.toUpperCase()})`);
      }
    },
    [languages, showToast],
  );

  const addCustomLanguage = useCallback(
    (pack: Omit<LanguagePack, 'isCustom'>) => {
      const cleanCode = pack.code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 12);
      if (!cleanCode) return;
      setCustomLanguages((prev) => {
        const next = prev.filter((p) => p.code !== cleanCode);
        return [...next, {...pack, code: cleanCode, isCustom: true}];
      });
      setLangCodeState(cleanCode);
      showToast(`${pack.nativeName} (${cleanCode.toUpperCase()})`);
    },
    [showToast],
  );

  const deleteCustomLanguage = useCallback(
    (code: string) => {
      setCustomLanguages((prev) => prev.filter((p) => p.code !== code));
      if (langCode === code) {
        setLangCodeState('ar');
      }
    },
    [langCode],
  );

  const setCurrencyCode = useCallback(
    (code: string) => {
      setCurrencyCodeState(code);
      setCurrencyVersion((v) => v + 1);
      const found = currencies.find((c) => c.code === code);
      if (found) {
        const label = activeLanguage.dir === 'rtl' ? found.nameAr : found.nameEn;
        const prefix = t('loc.toast.cur_changed', 'تم تفعيل العملة');
        showToast(`${prefix} ${label} (${found.symbol})`);
      }
    },
    [currencies, activeLanguage.dir, t, showToast],
  );

  const setConvertAmounts = useCallback((v: boolean) => {
    setConvertAmountsState(v);
    setCurrencyVersion((ver) => ver + 1);
  }, []);

  const syncCurrencySymbolFromSettings = useCallback(
    (symbol?: string) => {
      if (!symbol) return;
      const match = currencies.find((c) => c.symbol === symbol || c.code === symbol);
      if (match) {
        setCurrencyCodeState(match.code);
        setCurrencyVersion((v) => v + 1);
      }
    },
    [currencies],
  );

  const addCustomCurrency = useCallback(
    (c: Omit<CurrencyConfig, 'isCustom'>) => {
      const cleanCode = c.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8) || 'CUR';
      const nextItem: CurrencyConfig = {
        ...c,
        code: cleanCode,
        symbol: c.symbol.trim() || cleanCode,
        rateFromBase: Number(c.rateFromBase) > 0 ? Number(c.rateFromBase) : 1,
        decimals: Math.max(0, Math.min(3, Number(c.decimals) || 0)),
        isCustom: true,
      };
      setCustomCurrencies((prev) => [...prev.filter((x) => x.code !== cleanCode), nextItem]);
      setCurrencyCodeState(cleanCode);
      setCurrencyVersion((v) => v + 1);
      showToast(`${nextItem.nameAr || nextItem.nameEn} (${nextItem.symbol})`);
    },
    [showToast],
  );

  const updateCurrencyRate = useCallback((code: string, rateFromBase: number, decimals?: number) => {
    const cleanCode = code.trim().toUpperCase();
    const baseItem =
      BUILTIN_CURRENCIES.find((c) => c.code === cleanCode) ??
      customCurrencies.find((c) => c.code === cleanCode);
    if (!baseItem) return;
    const validRate = Number(rateFromBase) > 0 ? Number(rateFromBase) : baseItem.rateFromBase;
    const validDecimals =
      decimals !== undefined ? Math.max(0, Math.min(3, Number(decimals) || 0)) : baseItem.decimals;
    const updated: CurrencyConfig = {
      ...baseItem,
      rateFromBase: validRate,
      decimals: validDecimals,
      isCustom: true,
    };
    setCustomCurrencies((prev) => [...prev.filter((x) => x.code !== cleanCode), updated]);
    setCurrencyVersion((v) => v + 1);
  }, [customCurrencies]);

  const deleteCustomCurrency = useCallback(
    (code: string) => {
      setCustomCurrencies((prev) => prev.filter((c) => c.code !== code));
      if (currencyCode === code && !BUILTIN_CURRENCIES.some((b) => b.code === code)) {
        setCurrencyCodeState('SAR');
      }
      setCurrencyVersion((v) => v + 1);
    },
    [currencyCode],
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme: activeTheme,
      themeId,
      customAccentHex,
      setThemeId,
      setCustomAccentHex,
      languages,
      activeLanguage,
      setLanguage,
      addCustomLanguage,
      deleteCustomLanguage,
      t,
      currencies,
      activeCurrency,
      currencyVersion,
      convertAmounts,
      setConvertAmounts,
      setCurrencyCode,
      syncCurrencySymbolFromSettings,
      addCustomCurrency,
      updateCurrencyRate,
      deleteCustomCurrency,
      toast,
      showToast,
    }),
    [
      activeTheme,
      themeId,
      customAccentHex,
      setThemeId,
      setCustomAccentHex,
      languages,
      activeLanguage,
      setLanguage,
      addCustomLanguage,
      deleteCustomLanguage,
      t,
      currencies,
      activeCurrency,
      currencyVersion,
      convertAmounts,
      setConvertAmounts,
      setCurrencyCode,
      syncCurrencySymbolFromSettings,
      addCustomCurrency,
      updateCurrencyRate,
      deleteCustomCurrency,
      toast,
      showToast,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-[70] flex items-center gap-2 rounded-lg border border-white/15 bg-[#0b1736] px-4 py-2.5 text-xs font-bold text-white shadow-xl pointer-events-none max-w-[92vw]"
        >
          <span className="h-2 w-2 rounded-full bg-teal-400 shrink-0" />
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider');
  }
  return ctx;
}

import {
  ArrowLeftRight,
  Check,
  Coins,
  Download,
  Globe2,
  Languages,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {TRANSLATION_KEYS, WORLD_LANGUAGE_PRESETS, type LanguagePack} from '../lib/i18n.ts';
import {BUILTIN_CURRENCIES, THEME_PRESETS, usePreferences} from '../lib/preferences.tsx';
import {SearchableComboBox, type ComboBoxOption} from './SearchableComboBox.tsx';

interface LocalizationCurrencyViewProps {
  defaultCurrencySymbol?: string;
  canSyncSchoolCurrency?: boolean;
  onSyncCurrencySetting?: (symbol: string) => Promise<void> | void;
}

type StudioTab = 'currency' | 'language' | 'theme';

const ACCENT_SWATCHES = [
  '#1d4ed8',
  '#0f766e',
  '#0284c7',
  '#b45309',
  '#be123c',
  '#4338ca',
  '#047857',
];

export function LocalizationCurrencyView({
  defaultCurrencySymbol,
  canSyncSchoolCurrency = false,
  onSyncCurrencySetting,
}: LocalizationCurrencyViewProps) {
  const {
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
    convertAmounts,
    setConvertAmounts,
    setCurrencyCode,
    addCustomCurrency,
    updateCurrencyRate,
    deleteCustomCurrency,
    showToast,
  } = usePreferences();

  const isRtl = activeLanguage.dir === 'rtl';
  const [tab, setTab] = useState<StudioTab>('currency');

  // Currency ComboBox & Converter state
  const [convAmount, setConvAmount] = useState('1000');
  const [convFrom, setConvFrom] = useState('SAR');
  const [convTo, setConvTo] = useState(() => activeCurrency.code || 'USD');
  const [curSearch, setCurSearch] = useState('');

  // Add / Preset Currency state
  const [presetCurCode, setPresetCurCode] = useState('');
  const [newCurCode, setNewCurCode] = useState('');
  const [newCurSymbol, setNewCurSymbol] = useState('');
  const [newCurNameAr, setNewCurNameAr] = useState('');
  const [newCurNameEn, setNewCurNameEn] = useState('');
  const [newCurRate, setNewCurRate] = useState('1');
  const [newCurDecimals, setNewCurDecimals] = useState('2');
  const [syncingCur, setSyncingCur] = useState(false);

  // Add / Edit Language state
  const [worldPresetCode, setWorldPresetCode] = useState('');
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangName, setNewLangName] = useState('');
  const [newLangNative, setNewLangNative] = useState('');
  const [newLangDir, setNewLangDir] = useState<'rtl' | 'ltr'>('ltr');
  const [dictSearch, setDictSearch] = useState('');
  const [newLangMap, setNewLangMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(TRANSLATION_KEYS.map((k) => [k.key, activeLanguage.translations[k.key] ?? k.defaultAr])),
  );

  const currencyOptions = useMemo<ComboBoxOption[]>(
    () =>
      currencies.map((cur) => ({
        value: cur.code,
        label: isRtl ? cur.nameAr : cur.nameEn,
        sublabel: `${cur.code} · ×${cur.rateFromBase}${cur.region ? ` · ${cur.region}` : ''}`,
        badge: cur.symbol,
        keywords: `${cur.code} ${cur.symbol} ${cur.nameAr} ${cur.nameEn} ${cur.region ?? ''}`,
      })),
    [currencies, isRtl],
  );

  const filteredCurrencies = useMemo(() => {
    const q = curSearch.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        (c.region ?? '').toLowerCase().includes(q),
    );
  }, [currencies, curSearch]);

  const convertedValue = useMemo(() => {
    const amt = Number(convAmount);
    if (!Number.isFinite(amt)) return 0;
    const fromCur = currencies.find((c) => c.code === convFrom) ?? currencies[0];
    const toCur = currencies.find((c) => c.code === convTo) ?? currencies[0];
    if (!fromCur || !toCur || fromCur.rateFromBase <= 0) return amt;
    return (amt / fromCur.rateFromBase) * toCur.rateFromBase;
  }, [convAmount, convFrom, convTo, currencies]);

  const toCurObj = currencies.find((c) => c.code === convTo) ?? activeCurrency;

  const languageOptions = useMemo<ComboBoxOption[]>(
    () =>
      languages.map((l) => ({
        value: l.code,
        label: l.nativeName,
        sublabel: `${l.name} · ${l.dir.toUpperCase()}`,
        badge: l.code.toUpperCase(),
        keywords: `${l.code} ${l.name} ${l.nativeName} ${l.dir}`,
      })),
    [languages],
  );

  const worldPresetOptions = useMemo<ComboBoxOption[]>(
    () =>
      WORLD_LANGUAGE_PRESETS.map((p) => ({
        value: p.code,
        label: `${p.nativeName} — ${p.name}`,
        sublabel: `${p.region} · ${p.dir.toUpperCase()} · ${p.sampleGreeting}`,
        badge: p.code.toUpperCase(),
        keywords: `${p.code} ${p.name} ${p.nativeName} ${p.region}`,
      })),
    [],
  );

  const filteredDictKeys = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    if (!q) return TRANSLATION_KEYS;
    return TRANSLATION_KEYS.filter(
      (item) =>
        item.key.toLowerCase().includes(q) ||
        item.labelAr.toLowerCase().includes(q) ||
        item.defaultAr.toLowerCase().includes(q) ||
        (newLangMap[item.key] ?? '').toLowerCase().includes(q),
    );
  }, [dictSearch, newLangMap]);

  function handlePresetCurrencyPick(code: string) {
    setPresetCurCode(code);
    const cur = currencies.find((c) => c.code === code) ?? BUILTIN_CURRENCIES.find((c) => c.code === code);
    if (!cur) return;
    setNewCurCode(cur.code);
    setNewCurSymbol(cur.symbol);
    setNewCurNameAr(cur.nameAr);
    setNewCurNameEn(cur.nameEn);
    setNewCurRate(String(cur.rateFromBase));
    setNewCurDecimals(String(cur.decimals));
  }

  function handleSaveCustomCurrency(e: React.FormEvent) {
    e.preventDefault();
    if (!newCurCode.trim() || !newCurSymbol.trim()) return;
    addCustomCurrency({
      code: newCurCode.trim().toUpperCase(),
      symbol: newCurSymbol.trim(),
      nameAr: newCurNameAr.trim() || newCurNameEn.trim() || newCurCode.trim().toUpperCase(),
      nameEn: newCurNameEn.trim() || newCurNameAr.trim() || newCurCode.trim().toUpperCase(),
      rateFromBase: Number(newCurRate) > 0 ? Number(newCurRate) : 1,
      decimals: Number(newCurDecimals) || 0,
    });
    setConvTo(newCurCode.trim().toUpperCase());
    setPresetCurCode('');
    setNewCurCode('');
    setNewCurSymbol('');
    setNewCurNameAr('');
    setNewCurNameEn('');
    setNewCurRate('1');
    setNewCurDecimals('2');
  }

  async function handleSyncSchoolDefault() {
    if (!onSyncCurrencySetting) return;
    setSyncingCur(true);
    try {
      await onSyncCurrencySetting(activeCurrency.symbol);
      showToast(
        isRtl
          ? `تم تعميم العملة (${activeCurrency.symbol}) كعملة افتراضية للمنظومة`
          : `Default school currency updated to ${activeCurrency.symbol}`,
      );
    } finally {
      setSyncingCur(false);
    }
  }

  function handlePickWorldLangPreset(code: string) {
    setWorldPresetCode(code);
    const p = WORLD_LANGUAGE_PRESETS.find((x) => x.code === code);
    if (!p) return;
    setNewLangCode(p.code);
    setNewLangName(p.name);
    setNewLangNative(p.nativeName);
    setNewLangDir(p.dir);
  }

  function handleSaveCustomLanguage(e: React.FormEvent) {
    e.preventDefault();
    if (!newLangCode.trim() || !(newLangNative.trim() || newLangName.trim())) return;
    addCustomLanguage({
      code: newLangCode.trim().toLowerCase(),
      name: newLangName.trim() || newLangNative.trim(),
      nativeName: newLangNative.trim() || newLangName.trim(),
      dir: newLangDir,
      translations: newLangMap,
    });
    setWorldPresetCode('');
    setNewLangCode('');
    setNewLangName('');
    setNewLangNative('');
  }

  function handleExportLanguageJson(lang: LanguagePack) {
    const blob = new Blob([JSON.stringify(lang, null, 2)], {type: 'application/json;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-school-lang-${lang.code}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleImportLanguageJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<LanguagePack>;
      if (!parsed.code || !parsed.translations || typeof parsed.translations !== 'object') {
        showToast(isRtl ? 'ملف اللغة غير صالح' : 'Invalid language JSON file', 'info');
        return;
      }
      addCustomLanguage({
        code: String(parsed.code),
        name: String(parsed.name ?? parsed.nativeName ?? parsed.code),
        nativeName: String(parsed.nativeName ?? parsed.name ?? parsed.code),
        dir: parsed.dir === 'rtl' ? 'rtl' : 'ltr',
        translations: parsed.translations as Record<string, string>,
      });
    } catch {
      showToast(isRtl ? 'تعذر قراءة ملف JSON' : 'Could not read JSON file', 'info');
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header & Active Status Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-slate-900">
            {t('loc.title', 'Languages, Currencies & Themes Center')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('loc.subtitle', 'Select any language or currency via searchable ComboBox — changes apply instantly across all pages')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <div className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 font-bold text-amber-900">
            <Coins className="h-3.5 w-3.5 text-amber-600" />
            <span className="font-mono-nums">{activeCurrency.code} ({activeCurrency.symbol})</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 font-bold text-teal-900">
            <Languages className="h-3.5 w-3.5 text-teal-700" />
            <span>{activeLanguage.nativeName} · {activeLanguage.dir.toUpperCase()}</span>
          </div>
        </div>
      </div>

      {/* Quick Global Switcher Card (Always visible — both ComboBoxes side by side!) */}
      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 md:grid-cols-2">
        <div className="space-y-2">
          <SearchableComboBox
            label={t('loc.currency.select', 'Active Currency (Searchable ComboBox)')}
            options={currencyOptions}
            value={activeCurrency.code}
            onChange={(code) => {
              setCurrencyCode(code);
              setConvTo(code);
            }}
            searchPlaceholder={isRtl ? 'ابحث باسم العملة أو الرمز (IQD, USD, EUR)...' : 'Search currency (IQD, USD, EUR)...'}
            emptyText={t('common.no_results', 'No results')}
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={convertAmounts}
              onChange={(e) => setConvertAmounts(e.target.checked)}
              className="accent-blue-700"
            />
            <span>{t('loc.currency.convert', 'Convert all amounts using exchange rate')}</span>
          </label>
        </div>

        <div className="space-y-2">
          <SearchableComboBox
            label={t('loc.lang.select', 'Select App Language Directly')}
            options={languageOptions}
            value={activeLanguage.code}
            onChange={(code) => {
              setLanguage(code);
              const nextLang = languages.find((l) => l.code === code);
              if (nextLang) {
                setNewLangMap(
                  Object.fromEntries(
                    TRANSLATION_KEYS.map((k) => [k.key, nextLang.translations[k.key] ?? k.defaultAr]),
                  ),
                );
              }
            }}
            searchPlaceholder={isRtl ? 'ابحث باسم اللغة (العربية، English، کوردی)...' : 'Search language (Arabic, English, Turkish)...'}
            emptyText={t('common.no_results', 'No results')}
          />
          <p className="text-[11px] text-slate-500 pt-1">
            {isRtl
              ? `الاتجاه الفعّال حالياً: من اليمين إلى اليسار (RTL) — ${activeLanguage.nativeName}`
              : `Active direction: ${activeLanguage.dir.toUpperCase()} — ${activeLanguage.nativeName}`}
          </p>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            {key: 'currency', icon: Coins, label: t('loc.tab.currency', 'Currencies & Exchange')},
            {key: 'language', icon: Languages, label: t('loc.tab.language', 'Languages & Direction')},
            {key: 'theme', icon: Palette, label: t('loc.tab.theme', 'Themes & Appearance')},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CURRENCIES, CONVERTER & ADD/EDIT */}
      {tab === 'currency' && (
        <div className="space-y-5">
          {/* Interactive Currency Converter Calculator */}
          <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-blue-700" />
                  <span>{t('loc.currency.converter', 'Instant Currency Converter')}</span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isRtl
                    ? 'احسب قيمة الرسوم أو الرواتب مباشرة بين أي عملتين حسب أسعار الصرف الحالية'
                    : 'Calculate tuition fees or payroll between any two currencies instantaneously'}
                </p>
              </div>
              {canSyncSchoolCurrency && onSyncCurrencySetting && (
                <button
                  type="button"
                  disabled={syncingCur || defaultCurrencySymbol === activeCurrency.symbol}
                  onClick={() => void handleSyncSchoolDefault()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {defaultCurrencySymbol === activeCurrency.symbol
                      ? isRtl
                        ? 'معتمدة كعملة افتراضية'
                        : 'Already Default'
                      : t('loc.currency.sync', 'Set as Default School Currency')}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 items-end">
              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isRtl ? 'المبلغ' : 'Amount'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono-nums text-sm font-bold text-slate-900"
                />
              </div>
              <div className="md:col-span-3">
                <SearchableComboBox
                  label={isRtl ? 'من عملة' : 'From'}
                  options={currencyOptions}
                  value={convFrom}
                  onChange={setConvFrom}
                  searchPlaceholder={t('common.search', 'Search...')}
                />
              </div>
              <div className="flex justify-center md:col-span-1">
                <button
                  type="button"
                  onClick={() => {
                    setConvFrom(convTo);
                    setConvTo(convFrom);
                  }}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  aria-label="Swap currencies"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
              </div>
              <div className="md:col-span-3">
                <SearchableComboBox
                  label={isRtl ? 'إلى عملة' : 'To'}
                  options={currencyOptions}
                  value={convTo}
                  onChange={setConvTo}
                  searchPlaceholder={t('common.search', 'Search...')}
                />
              </div>
              <div className="md:col-span-2 rounded-md border border-blue-200 bg-white px-3 py-2 min-h-[42px] flex flex-col justify-center">
                <span className="text-[10px] font-semibold text-slate-500">
                  {isRtl ? 'الناتج' : 'Result'}
                </span>
                <span className="font-mono-nums text-sm font-bold text-blue-900 truncate">
                  {convertedValue.toLocaleString('en-US', {
                    minimumFractionDigits: toCurObj.decimals,
                    maximumFractionDigits: toCurObj.decimals,
                  })}{' '}
                  {toCurObj.symbol}
                </span>
              </div>
            </div>
          </section>

          {/* Add / Update Custom Currency Form with Preset ComboBox */}
          <form
            onSubmit={handleSaveCustomCurrency}
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-blue-700" />
                <span>{t('loc.currency.add', 'Add Custom Currency')}</span>
              </h3>
              <span className="text-[11px] text-slate-500">
                {isRtl
                  ? 'اختر من القائمة الجاهزة أو أدخل عملتك المخصصة مباشرة'
                  : 'Pick from presets or define a custom currency'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SearchableComboBox
                label={isRtl ? 'اختيار سريع من العملات العالمية (تعبئة تلقائية)' : 'Quick Preset Currency (auto-fill)'}
                options={currencyOptions}
                value={presetCurCode}
                onChange={handlePresetCurrencyPick}
                placeholder={isRtl ? 'ابحث واختر عملة للتعبئة أو تعديل سعرها...' : 'Pick a currency to auto-fill or edit rate...'}
                searchPlaceholder={t('common.search', 'Search...')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">ISO Code *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newCurCode}
                  onChange={(e) => setNewCurCode(e.target.value)}
                  placeholder="IQD / USD"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الرمز *' : 'Symbol *'}
                </label>
                <input
                  type="text"
                  required
                  value={newCurSymbol}
                  onChange={(e) => setNewCurSymbol(e.target.value)}
                  placeholder="د.ع / $"
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الاسم بالعربية' : 'Arabic Name'}
                </label>
                <input
                  type="text"
                  value={newCurNameAr}
                  onChange={(e) => setNewCurNameAr(e.target.value)}
                  placeholder="دينار عراقي"
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الاسم بالإنجليزية' : 'English Name'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newCurNameEn}
                  onChange={(e) => setNewCurNameEn(e.target.value)}
                  placeholder="Iraqi Dinar"
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'سعر الصرف (لكل 1 ر.س)' : 'Rate (per 1 SAR)'}
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  value={newCurRate}
                  onChange={(e) => setNewCurRate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الكسور العشرية' : 'Decimals'}
                </label>
                <select
                  value={newCurDecimals}
                  onChange={(e) => setNewCurDecimals(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono-nums"
                >
                  <option value="0">0</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-5 py-2 font-bold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isRtl ? 'حفظ وتفعيل العملة فوراً' : 'Save & Activate Currency'}</span>
              </button>
            </div>
          </form>

          {/* All Available Currencies Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                {isRtl
                  ? `قائمة العملات المعتمدة (${filteredCurrencies.length})`
                  : `Available Currencies (${filteredCurrencies.length})`}
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={curSearch}
                  onChange={(e) => setCurSearch(e.target.value)}
                  placeholder={t('common.search', 'Search...')}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 ps-8 pe-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                    <th className="px-4 py-2.5 text-start">ISO</th>
                    <th className="px-4 py-2.5 text-start">{isRtl ? 'الرمز' : 'Symbol'}</th>
                    <th className="px-4 py-2.5 text-start">{isRtl ? 'العملة' : 'Name'}</th>
                    <th className="px-4 py-2.5 text-start">{isRtl ? 'سعر الصرف' : 'Rate (vs 1 SAR)'}</th>
                    <th className="px-4 py-2.5 text-start">{isRtl ? 'الإجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCurrencies.map((cur) => {
                    const isSelected = cur.code === activeCurrency.code;
                    return (
                      <tr key={cur.code} className={isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/70'}>
                        <td className="px-4 py-2.5 font-mono-nums font-bold text-slate-900">
                          {cur.code}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex min-w-[2.2rem] justify-center rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono-nums font-bold">
                            {cur.symbol}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">
                            {isRtl ? cur.nameAr : cur.nameEn}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {cur.region ? `${cur.region} · ` : ''}
                            {isRtl ? cur.nameEn : cur.nameAr}
                          </p>
                        </td>
                        <td className="px-4 py-2.5">
                          <input
                            type="number"
                            step="0.0001"
                            min="0.0001"
                            defaultValue={cur.rateFromBase}
                            aria-label={`Rate ${cur.code}`}
                            onBlur={(e) => {
                              const nextRate = Number(e.target.value);
                              if (nextRate > 0 && nextRate !== cur.rateFromBase) {
                                updateCurrencyRate(cur.code, nextRate, cur.decimals);
                              }
                            }}
                            className="w-24 rounded border border-slate-300 bg-white px-2 py-1 font-mono-nums text-xs"
                          />
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setCurrencyCode(cur.code);
                                setConvTo(cur.code);
                              }}
                              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-bold transition-colors ${
                                isSelected
                                  ? 'bg-teal-600 text-white'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-800'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                              <span>{isSelected ? t('common.active', 'Active') : isRtl ? 'تفعيل' : 'Use'}</span>
                            </button>
                            {cur.isCustom && (
                              <button
                                type="button"
                                onClick={() => deleteCustomCurrency(cur.code)}
                                className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                                title={t('common.delete', 'Delete')}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: LANGUAGES & CONSISTENT RTL/LTR STUDIO */}
      {tab === 'language' && (
        <div className="space-y-5">
          {/* Active Language Cards */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {isRtl ? 'اللغات المفعّلة في المنظومة' : 'Installed Languages'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isRtl
                    ? 'انقر على أي لغة لتطبيقها وتوحيد اتجاه الصفحات (RTL / LTR) مباشرة'
                    : 'Click any language to instantly apply translations and consistent RTL/LTR alignment'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleExportLanguageJson(activeLanguage)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('loc.lang.export', 'Export JSON')}</span>
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-800 hover:bg-blue-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t('loc.lang.import', 'Import JSON')}</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleImportLanguageJson(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {languages.map((lang) => {
                const selected = lang.code === activeLanguage.code;
                return (
                  <div
                    key={lang.code}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600/30'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setLanguage(lang.code)}
                      className="flex flex-1 items-center gap-3 text-start min-w-0"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 font-mono-nums text-xs font-bold text-slate-900">
                        {lang.code.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{lang.nativeName}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {lang.name} · {lang.dir.toUpperCase()}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {selected && <Check className="h-4 w-4 text-blue-700" />}
                      {lang.isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomLanguage(lang.code)}
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                          title={t('common.delete', 'Delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Add World / Custom Language Studio */}
          <form
            onSubmit={handleSaveCustomLanguage}
            className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Globe2 className="h-4 w-4 text-teal-700" />
                <span>{t('loc.lang.add', 'Add World or Custom Language')}</span>
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SearchableComboBox
                label={isRtl ? 'اختر لغة من الكتالوج العالمي (14+ لغة)' : 'World Language Preset Catalog'}
                options={worldPresetOptions}
                value={worldPresetCode}
                onChange={handlePickWorldLangPreset}
                placeholder={isRtl ? 'اختر لغة عالمية لملء الكود والاتجاه تلقائياً...' : 'Select a world language preset...'}
                searchPlaceholder={t('common.search', 'Search...')}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">ISO Code *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newLangCode}
                  onChange={(e) => setNewLangCode(e.target.value)}
                  placeholder="de / fa / ur"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الاسم الأصلي *' : 'Native Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={newLangNative}
                  onChange={(e) => setNewLangNative(e.target.value)}
                  placeholder="Deutsch / فارسی"
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isRtl ? 'الاسم بالإنجليزية' : 'English Name'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={newLangName}
                  onChange={(e) => setNewLangName(e.target.value)}
                  placeholder="German"
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {t('loc.lang.dir', 'Direction')}
                </label>
                <select
                  value={newLangDir}
                  onChange={(e) => setNewLangDir(e.target.value as 'rtl' | 'ltr')}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="rtl">RTL (Right to Left)</option>
                  <option value="ltr">LTR (Left to Right)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800">
                  {isRtl
                    ? `قاموس الترجمة (${filteredDictKeys.length} مصطلح)`
                    : `Translation Dictionary (${filteredDictKeys.length} keys)`}
                </span>
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={dictSearch}
                    onChange={(e) => setDictSearch(e.target.value)}
                    placeholder={t('common.search', 'Search...')}
                    className="w-full rounded-md border border-slate-300 bg-white py-1 ps-8 pe-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 pe-1">
                {filteredDictKeys.map((item) => (
                  <div
                    key={item.key}
                    className="grid grid-cols-1 gap-1.5 rounded border border-slate-200 bg-white p-2 sm:grid-cols-2 sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-700 truncate">{item.labelAr}</p>
                      <p className="font-mono-nums text-[10px] text-slate-400 truncate">{item.key}</p>
                    </div>
                    <input
                      type="text"
                      dir={newLangDir}
                      value={newLangMap[item.key] ?? item.defaultAr}
                      onChange={(e) =>
                        setNewLangMap((prev) => ({...prev, [item.key]: e.target.value}))
                      }
                      className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-5 py-2 font-bold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isRtl ? 'حفظ وتفعيل اللغة مباشرة' : 'Save & Activate Language'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: THEMES & ACCENT STUDIO */}
      {tab === 'theme' && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {THEME_PRESETS.map((preset) => {
              const selected = preset.id === themeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setThemeId(preset.id);
                    setCustomAccentHex(null);
                  }}
                  className={`flex items-center justify-between gap-3 rounded-lg border p-4 text-start transition-all ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex -space-x-1 rtl:space-x-reverse shrink-0">
                      {preset.previewSwatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-6 w-6 rounded-full border border-white shadow-xs"
                          style={{backgroundColor: hex}}
                        />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {isRtl ? preset.nameAr : preset.nameEn}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {isRtl ? preset.nameEn : preset.nameAr}
                      </p>
                    </div>
                  </div>
                  {selected && <Check className="h-4 w-4 text-blue-700 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-slate-900">
                {isRtl ? 'تخصيص اللون الأساسي للأزرار والتحديد' : 'Custom Primary Accent Color'}
              </p>
              {customAccentHex && (
                <button
                  type="button"
                  onClick={() => setCustomAccentHex(null)}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isRtl ? 'استعادة لون النمط' : 'Reset'}</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setCustomAccentHex(hex)}
                  aria-label={hex}
                  className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-105 ${
                    customAccentHex === hex ? 'border-slate-950 scale-110' : 'border-white shadow-sm'
                  }`}
                  style={{backgroundColor: hex}}
                />
              ))}
              <label className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 cursor-pointer">
                <span>{isRtl ? 'لون حر:' : 'Custom:'}</span>
                <input
                  type="color"
                  value={customAccentHex || '#1d4ed8'}
                  onChange={(e) => setCustomAccentHex(e.target.value)}
                  className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

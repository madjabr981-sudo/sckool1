import {
  ArrowUpRight,
  Check,
  Coins,
  Languages,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {TRANSLATION_KEYS, WORLD_LANGUAGE_PRESETS} from '../lib/i18n.ts';
import {THEME_PRESETS, usePreferences} from '../lib/preferences.tsx';
import {Modal} from './Modal.tsx';
import {SearchableComboBox, type ComboBoxOption} from './SearchableComboBox.tsx';

interface PreferencesToolbarProps {
  compact?: boolean;
  onSyncCurrencySetting?: (symbol: string) => void;
  onOpenLocalizationPage?: () => void;
}

const ACCENT_SWATCHES = [
  '#1d4ed8',
  '#0f766e',
  '#0284c7',
  '#b45309',
  '#be123c',
  '#4338ca',
  '#047857',
];

export function PreferencesToolbar({
  compact = false,
  onSyncCurrencySetting,
  onOpenLocalizationPage,
}: PreferencesToolbarProps) {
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
    deleteCustomCurrency,
  } = usePreferences();

  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  // Add custom currency state
  const [newCurCode, setNewCurCode] = useState('');
  const [newCurSymbol, setNewCurSymbol] = useState('');
  const [newCurName, setNewCurName] = useState('');
  const [newCurRate, setNewCurRate] = useState('1');
  const [newCurDecimals, setNewCurDecimals] = useState('0');

  // Add custom language state
  const [showAddLang, setShowAddLang] = useState(false);
  const [presetLangCode, setPresetLangCode] = useState('');
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangName, setNewLangName] = useState('');
  const [newLangDir, setNewLangDir] = useState<'rtl' | 'ltr'>('ltr');
  const [newLangMap, setNewLangMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(TRANSLATION_KEYS.map((k) => [k.key, k.defaultAr])),
  );

  const isRtl = activeLanguage.dir === 'rtl';

  const currencyOptions = useMemo<ComboBoxOption[]>(
    () =>
      currencies.map((cur) => ({
        value: cur.code,
        label: isRtl ? cur.nameAr : cur.nameEn,
        sublabel: `${cur.code} · ×${cur.rateFromBase}${cur.region ? ` · ${cur.region}` : ''}`,
        badge: cur.symbol,
        keywords: `${cur.code} ${cur.nameAr} ${cur.nameEn} ${cur.symbol} ${cur.region ?? ''}`,
      })),
    [currencies, isRtl],
  );

  const languageOptions = useMemo<ComboBoxOption[]>(
    () =>
      languages.map((lang) => ({
        value: lang.code,
        label: lang.nativeName,
        sublabel: `${lang.name} · ${lang.dir.toUpperCase()}`,
        badge: lang.code.toUpperCase(),
        keywords: `${lang.code} ${lang.name} ${lang.nativeName} ${lang.dir}`,
      })),
    [languages],
  );

  const worldPresetOptions = useMemo<ComboBoxOption[]>(
    () =>
      WORLD_LANGUAGE_PRESETS.filter((p) => !languages.some((l) => l.code === p.code)).map((p) => ({
        value: p.code,
        label: `${p.nativeName} (${p.name})`,
        sublabel: `${p.region} · ${p.dir.toUpperCase()}`,
        badge: p.code.toUpperCase(),
        keywords: `${p.code} ${p.name} ${p.nativeName} ${p.region}`,
      })),
    [languages],
  );

  function handleSelectCurrency(code: string) {
    setCurrencyCode(code);
    const chosen = currencies.find((c) => c.code === code);
    if (chosen && onSyncCurrencySetting) {
      onSyncCurrencySetting(chosen.symbol);
    }
  }

  function handleApplyWorldPreset(code: string) {
    setPresetLangCode(code);
    const preset = WORLD_LANGUAGE_PRESETS.find((p) => p.code === code);
    if (preset) {
      setNewLangCode(preset.code);
      setNewLangName(preset.nativeName);
      setNewLangDir(preset.dir);
    }
  }

  function handleCreateCurrency(e: React.FormEvent) {
    e.preventDefault();
    if (!newCurCode.trim() || !newCurSymbol.trim()) return;
    const cleanSymbol = newCurSymbol.trim();
    addCustomCurrency({
      code: newCurCode.trim().toUpperCase(),
      symbol: cleanSymbol,
      nameAr: newCurName.trim() || newCurCode.trim().toUpperCase(),
      nameEn: newCurName.trim() || newCurCode.trim().toUpperCase(),
      rateFromBase: Number(newCurRate) > 0 ? Number(newCurRate) : 1,
      decimals: Number(newCurDecimals) || 0,
    });
    if (onSyncCurrencySetting) {
      onSyncCurrencySetting(cleanSymbol);
    }
    setNewCurCode('');
    setNewCurSymbol('');
    setNewCurName('');
    setNewCurRate('1');
    setNewCurDecimals('0');
  }

  function handleCreateLanguage(e: React.FormEvent) {
    e.preventDefault();
    if (!newLangCode.trim() || !newLangName.trim()) return;
    addCustomLanguage({
      code: newLangCode.trim().toLowerCase(),
      name: newLangName.trim(),
      nativeName: newLangName.trim(),
      dir: newLangDir,
      translations: newLangMap,
    });
    setShowAddLang(false);
    setPresetLangCode('');
    setNewLangCode('');
    setNewLangName('');
  }

  return (
    <>
      <div className="flex items-center gap-1 shrink-0">
        {/* Currency Quick Switcher */}
        <button
          type="button"
          onClick={() => setCurrencyOpen(true)}
          className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800 whitespace-nowrap shrink-0"
          title={t('header.currency', 'Currency')}
          aria-label={t('header.currency', 'Currency')}
        >
          <Coins className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <span className="font-mono-nums text-[11px]">{activeCurrency.symbol}</span>
        </button>

        {/* Language Quick Switcher */}
        <button
          type="button"
          onClick={() => setLangOpen(true)}
          className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800 whitespace-nowrap shrink-0"
          title={t('header.language', 'Language')}
          aria-label={t('header.language', 'Language')}
        >
          <Languages className="h-3.5 w-3.5 text-teal-700 shrink-0" />
          <span className="uppercase font-mono-nums text-[11px]">{activeLanguage.code}</span>
        </button>

        {/* Theme Palette Button */}
        <button
          type="button"
          onClick={() => setThemeOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-800 whitespace-nowrap shrink-0"
          title={t('header.themes', 'Themes')}
          aria-label={t('header.themes', 'Themes')}
        >
          <Palette className="h-3.5 w-3.5 text-blue-700 shrink-0" />
          {!compact && <span className="hidden 2xl:inline">{t('header.themes', 'Themes')}</span>}
        </button>
      </div>

      {/* Currency ComboBox & Custom Currency Modal */}
      <Modal
        open={currencyOpen}
        title={t('loc.tab.currency', 'Currencies & Exchange')}
        onClose={() => setCurrencyOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <SearchableComboBox
              label={t('loc.currency.select', 'Active Currency (Searchable ComboBox)')}
              options={currencyOptions}
              value={activeCurrency.code}
              onChange={handleSelectCurrency}
              searchPlaceholder={t('common.search', 'Search...')}
              emptyText={t('common.no_results', 'No results')}
              align="start"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertAmounts}
                  onChange={(e) => setConvertAmounts(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>{t('loc.currency.convert', 'Convert all amounts using exchange rate')}</span>
              </label>

              {onOpenLocalizationPage && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrencyOpen(false);
                    onOpenLocalizationPage();
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                >
                  <span>{t('header.manage_loc', 'Full Studio')}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {currencies.slice(0, 9).map((cur) => {
              const selected = cur.code === activeCurrency.code;
              return (
                <div
                  key={cur.code}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border p-2 transition-colors ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectCurrency(cur.code)}
                    className="flex flex-1 items-center gap-2 text-start min-w-0"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-white font-mono-nums text-[11px] font-bold text-slate-900">
                      {cur.symbol}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {isRtl ? cur.nameAr : cur.nameEn}
                      </p>
                      <p className="font-mono-nums text-[10px] text-slate-500">{cur.code}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {selected && <Check className="h-3.5 w-3.5 text-blue-700" />}
                    {cur.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomCurrency(cur.code)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50"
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

          <form
            onSubmit={handleCreateCurrency}
            className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/80 p-4"
          >
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-blue-700" />
              <span>{t('loc.currency.add', 'Add Custom Currency')}</span>
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">ISO *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newCurCode}
                  onChange={(e) => setNewCurCode(e.target.value)}
                  placeholder="LBP"
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono-nums uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  {isRtl ? 'الرمز *' : 'Symbol *'}
                </label>
                <input
                  type="text"
                  required
                  value={newCurSymbol}
                  onChange={(e) => setNewCurSymbol(e.target.value)}
                  placeholder="ل.ل"
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  {isRtl ? 'الاسم' : 'Name'}
                </label>
                <input
                  type="text"
                  value={newCurName}
                  onChange={(e) => setNewCurName(e.target.value)}
                  placeholder={isRtl ? 'ليرة لبنانية' : 'Lebanese Pound'}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  {isRtl ? 'الصرف' : 'Rate'}
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  value={newCurRate}
                  onChange={(e) => setNewCurRate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  {isRtl ? 'الكسور' : 'Decimals'}
                </label>
                <select
                  value={newCurDecimals}
                  onChange={(e) => setNewCurDecimals(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono-nums"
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
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('common.add', 'Add')}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Theme Colors Modal */}
      <Modal
        open={themeOpen}
        title={t('header.themes', 'Themes & Colors')}
        onClose={() => setThemeOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  className={`flex items-center justify-between gap-3 rounded-lg border p-3.5 text-start transition-all ${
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
                  <span>{isRtl ? 'استعادة' : 'Reset'}</span>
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
        </div>
      </Modal>

      {/* Full App Language ComboBox & Custom Creator Modal */}
      <Modal
        open={langOpen}
        title={t('loc.tab.language', 'Languages & Direction')}
        onClose={() => setLangOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <SearchableComboBox
              label={t('loc.lang.select', 'Select App Language Directly')}
              options={languageOptions}
              value={activeLanguage.code}
              onChange={(code) => setLanguage(code)}
              searchPlaceholder={t('common.search', 'Search...')}
              emptyText={t('common.no_results', 'No results')}
              align="start"
            />
            {onOpenLocalizationPage && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setLangOpen(false);
                    onOpenLocalizationPage();
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                >
                  <span>{t('header.manage_loc', 'Full Studio')}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {languages.map((lang) => {
              const selected = lang.code === activeLanguage.code;
              return (
                <div
                  key={lang.code}
                  className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className="flex flex-1 flex-col items-start text-start min-w-0"
                  >
                    <span className="font-bold text-slate-900 truncate w-full">
                      {lang.nativeName}
                    </span>
                    <span className="font-mono-nums text-[10px] text-slate-500">
                      {lang.code.toUpperCase()} · {lang.dir.toUpperCase()}
                    </span>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    {selected && <Check className="h-3.5 w-3.5 text-blue-700" />}
                    {lang.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomLanguage(lang.code)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50"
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

          <div className="border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setShowAddLang((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2 font-bold text-blue-800 hover:bg-blue-100"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {showAddLang
                  ? t('common.close', 'Close')
                  : t('loc.lang.add', 'Add World or Custom Language')}
              </span>
            </button>
          </div>

          {showAddLang && (
            <form
              onSubmit={handleCreateLanguage}
              className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              {worldPresetOptions.length > 0 && (
                <SearchableComboBox
                  label={isRtl ? 'اختر من اللغات العالمية الجاهزة (اختياري)' : 'Quick Preset World Language (optional)'}
                  options={worldPresetOptions}
                  value={presetLangCode}
                  onChange={handleApplyWorldPreset}
                  placeholder={isRtl ? 'اختر لغة عالمية لملء البيانات تلقائياً...' : 'Pick a preset language...'}
                  searchPlaceholder={t('common.search', 'Search...')}
                  emptyText={t('common.no_results', 'No results')}
                />
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">ISO *</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newLangCode}
                    onChange={(e) => setNewLangCode(e.target.value)}
                    placeholder="de / fa / ur"
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {isRtl ? 'اسم اللغة *' : 'Language Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={newLangName}
                    onChange={(e) => setNewLangName(e.target.value)}
                    placeholder="Deutsch / فارسی"
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    {t('loc.lang.dir', 'Direction')}
                  </label>
                  <select
                    value={newLangDir}
                    onChange={(e) => setNewLangDir(e.target.value as 'rtl' | 'ltr')}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="rtl">RTL</option>
                    <option value="ltr">LTR</option>
                  </select>
                </div>
              </div>

              <div className="max-h-52 overflow-y-auto rounded-md border border-slate-200 bg-white p-3 space-y-2">
                {TRANSLATION_KEYS.slice(0, 26).map((item) => (
                  <div key={item.key} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 sm:items-center">
                    <span className="text-[11px] font-semibold text-slate-600">{item.labelAr}</span>
                    <input
                      type="text"
                      value={newLangMap[item.key] ?? item.defaultAr}
                      onChange={(e) =>
                        setNewLangMap((prev) => ({...prev, [item.key]: e.target.value}))
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-md bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800"
                >
                  {t('common.save', 'Save')}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </>
  );
}

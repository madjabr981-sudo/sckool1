import {ArrowUpRight, Check, Download, QrCode, Upload} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {usePreferences} from '../lib/preferences.tsx';
import type {CompanySettings, SchoolDatabase} from '../types.ts';
import {DevExportDiagnosticsPanel} from './DevExportDiagnosticsPanel.tsx';
import {PreferencesToolbar} from './PreferencesToolbar.tsx';
import {SearchableComboBox, type ComboBoxOption} from './SearchableComboBox.tsx';

interface SettingsViewProps {
  data: SchoolDatabase;
  onUpdateSettings: (payload: Partial<CompanySettings>) => Promise<void>;
  onRestoreBackup: (payload: Partial<SchoolDatabase>) => Promise<void>;
  onOpenQrInstaller?: () => void;
  onOpenLocalizationPage?: () => void;
  cloudUserEmail?: string | null;
  onRefreshData?: () => Promise<void>;
}

export function SettingsView({
  data,
  onUpdateSettings,
  onRestoreBackup,
  onOpenQrInstaller,
  onOpenLocalizationPage,
  cloudUserEmail,
  onRefreshData,
}: SettingsViewProps) {
  const {
    currencies,
    activeCurrency,
    setCurrencyCode,
    languages,
    activeLanguage,
    setLanguage,
    syncCurrencySymbolFromSettings,
    t,
  } = usePreferences();
  const isRtl = activeLanguage.dir === 'rtl';
  const initial: CompanySettings = data.settings ?? {
    companyName: data.companyName,
    academicYear: data.academicYear,
    currency: 'ر.س',
    taxNumber: '',
    supportPhone: '',
    supportEmail: '',
    headquarters: '',
    sessionTimeoutMinutes: 30,
  };

  const [companyName, setCompanyName] = useState(initial.companyName);
  const [academicYear, setAcademicYear] = useState(initial.academicYear);
  const [currency, setCurrency] = useState(initial.currency);
  const [taxNumber, setTaxNumber] = useState(initial.taxNumber);
  const [supportPhone, setSupportPhone] = useState(initial.supportPhone);
  const [supportEmail, setSupportEmail] = useState(initial.supportEmail);
  const [headquarters, setHeadquarters] = useState(initial.headquarters);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(
    String(initial.sessionTimeoutMinutes ?? 30),
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [restoreError, setRestoreError] = useState('');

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

  useEffect(() => {
    if (!data.settings) return;
    setCompanyName(data.settings.companyName);
    setAcademicYear(data.settings.academicYear);
    setCurrency(data.settings.currency);
    setTaxNumber(data.settings.taxNumber);
    setSupportPhone(data.settings.supportPhone);
    setSupportEmail(data.settings.supportEmail);
    setHeadquarters(data.settings.headquarters);
    setSessionTimeoutMinutes(String(data.settings.sessionTimeoutMinutes ?? 30));
  }, [data.settings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    setRestoreError('');
    try {
      await onUpdateSettings({
        companyName,
        academicYear,
        currency,
        taxNumber,
        supportPhone,
        supportEmail,
        headquarters,
        sessionTimeoutMinutes: Number(sessionTimeoutMinutes) || 30,
      });
      syncCurrencySymbolFromSettings(currency);
      setSavedNotice(
        isRtl
          ? 'تم حفظ إعدادات المنظومة وسياسات الأمان بنجاح.'
          : 'Organization settings and security policies saved.',
      );
      setTimeout(() => setSavedNotice(''), 3000);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `school-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleFileRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SchoolDatabase>;
      await onRestoreBackup(parsed);
      setSavedNotice(
        isRtl
          ? 'تمت استعادة النسخة الاحتياطية لقاعدة البيانات بنجاح.'
          : 'Database backup restored successfully.',
      );
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'تعذر قراءة أو استعادة ملف النسخة الاحتياطية.',
      );
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {t('settings.title', 'إعدادات الشركة التعليمية والأمان')}
          </h2>
          <p className="text-xs text-slate-500">
            {t('settings.subtitle', 'البيانات المؤسسية، الألوان واللغات والعملات، إغلاق الجلسة التلقائي، وتنزيل مشروع VS Code')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PreferencesToolbar
            onOpenLocalizationPage={onOpenLocalizationPage}
            onSyncCurrencySetting={(symbol) => {
              setCurrency(symbol);
              void onUpdateSettings({currency: symbol});
            }}
          />
          {onOpenLocalizationPage && (
            <button
              type="button"
              onClick={onOpenLocalizationPage}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 hover:bg-blue-100"
            >
              <span>{t('nav.localization', 'Languages & Currencies')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {savedNotice}
        </div>
      )}
      {restoreError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {restoreError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isRtl ? 'اسم الشركة التعليمية' : 'Organization Name'}
            </label>
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isRtl ? 'العام الدراسي' : 'Academic Year'}
            </label>
            <input
              type="text"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SearchableComboBox
            label={isRtl ? 'العملة المعتمدة (ComboBox مباشر)' : 'Default Currency (ComboBox)'}
            options={currencyOptions}
            value={activeCurrency.code}
            onChange={(code) => {
              setCurrencyCode(code);
              const chosen = currencies.find((c) => c.code === code);
              if (chosen) setCurrency(chosen.symbol);
            }}
            searchPlaceholder={t('common.search', 'Search...')}
          />
          <SearchableComboBox
            label={isRtl ? 'لغة التطبيق الفعّالة (ComboBox مباشر)' : 'Active App Language (ComboBox)'}
            options={languageOptions}
            value={activeLanguage.code}
            onChange={(code) => setLanguage(code)}
            searchPlaceholder={t('common.search', 'Search...')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isRtl ? 'الرقم الضريبي' : 'Tax Number'}
            </label>
            <input
              type="text"
              value={taxNumber}
              onChange={(e) => setTaxNumber(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isRtl ? 'إغلاق الجلسة التلقائي (دقيقة)' : 'Session Timeout (minutes)'}
            </label>
            <input
              type="number"
              min={5}
              max={120}
              value={sessionTimeoutMinutes}
              onChange={(e) => setSessionTimeoutMinutes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">هاتف الإدارة المركزية</label>
            <input
              type="text"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">البريد الرسمي</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums focus:border-blue-800 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان المقر الرئيسي</label>
          <input
            type="text"
            value={headquarters}
            onChange={(e) => setHeadquarters(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-800 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>نسخ احتياطي (JSON)</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100">
              <Upload className="h-3.5 w-3.5" />
              <span>استعادة نسخة (JSON)</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleFileRestore(e)}
                className="hidden"
              />
            </label>
            {onOpenQrInstaller && (
              <button
                type="button"
                onClick={onOpenQrInstaller}
                className="inline-flex items-center gap-1.5 rounded-md border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>باركود تثبيت التطبيق على الأجهزة</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
          </button>
        </div>
      </form>

      {/* VS Code Project Export & Full App Diagnostics */}
      <DevExportDiagnosticsPanel
        cloudUserEmail={cloudUserEmail}
        onRefreshData={onRefreshData}
        canExportSource={true}
      />

      {/* Audit Logs */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">سجل التدقيق الأمني والعمليات</h3>
          <p className="text-xs text-slate-500">
            توثيق آلي لجميع التعديلات المالية، الصلاحيات، وحركة البوابة الذكية
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                <th className="px-4 py-3">التوقيت</th>
                <th className="px-4 py-3">المنفذ</th>
                <th className="px-4 py-3">القسم</th>
                <th className="px-4 py-3">الإجراء</th>
                <th className="px-4 py-3">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(data.auditLogs ?? []).slice(0, 20).map((log) => (
                <tr key={log.id} className="hover:bg-blue-50/20">
                  <td className="px-4 py-2.5 font-mono-nums text-slate-500 whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{log.actor}</td>
                  <td className="px-4 py-2.5 font-medium text-blue-800">{log.module}</td>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{log.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import {
  Award,
  BookOpen,
  Bot,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Lock,
  Megaphone,
  Phone,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  api,
  formatCurrency,
  getGradeRating,
  INVOICE_STATUS_LABEL,
  MATERIAL_TYPE_LABEL,
  STUDENT_STATUS_LABEL,
} from '../lib/api.ts';
import {usePreferences} from '../lib/preferences.tsx';
import type {
  AttendanceRecord,
  CurriculumLesson,
  CurriculumMaterialType,
  DigitalCertificate,
  ExamGrade,
  Invoice,
  PublicPortalPayload,
  Student,
} from '../types.ts';
import {PWAInstallHeaderButton} from './AppInstallQrCenter.tsx';
import {PreferencesToolbar} from './PreferencesToolbar.tsx';

interface PublicCustomerPortalProps {
  onOpenAdminLogin: () => void;
  onOpenQrInstaller: () => void;
  ownerInitialized: boolean;
}

type PublicTabKey = 'lessons' | 'admissions' | 'lookup' | 'schools';

function safeExternalHref(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

const PUBLIC_PORTAL_CACHE_KEY = 'smart_school_public_portal_v1';

function readCachedPublicPortal(): PublicPortalPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PUBLIC_PORTAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicPortalPayload;
    return parsed && Array.isArray(parsed.branches) ? parsed : null;
  } catch {
    return null;
  }
}

export function PublicCustomerPortal({
  onOpenAdminLogin,
  onOpenQrInstaller,
  ownerInitialized,
}: PublicCustomerPortalProps) {
  const {t, activeLanguage, currencyVersion} = usePreferences();
  void currencyVersion;
  const [portal, setPortal] = useState<PublicPortalPayload | null>(() => readCachedPublicPortal());
  const [loading, setLoading] = useState(() => !readCachedPublicPortal());
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<PublicTabKey>('lessons');

  // Curriculum filters & public tutor Q&A
  const [lessonSearch, setLessonSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | CurriculumMaterialType>('all');
  const [activeQaLesson, setActiveQaLesson] = useState<CurriculumLesson | null>(null);
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorMode, setTutorMode] = useState<'explain' | 'mindmap' | 'practice'>('explain');
  const [tutorReply, setTutorReply] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState('');

  // Public student registration form
  const [admFullName, setAdmFullName] = useState('');
  const [admBranchId, setAdmBranchId] = useState('');
  const [admGrade, setAdmGrade] = useState('الأول الثانوي');
  const [admBirthDate, setAdmBirthDate] = useState('');
  const [admGuardianName, setAdmGuardianName] = useState('');
  const [admGuardianPhone, setAdmGuardianPhone] = useState('');
  const [admNotes, setAdmNotes] = useState('');
  const [admSubmitting, setAdmSubmitting] = useState(false);
  const [admError, setAdmError] = useState('');
  const [admReceipt, setAdmReceipt] = useState<{
    receiptNumber: string;
    branchName: string;
    submittedAt: string;
    studentName: string;
  } | null>(null);

  // Parent / student lookup
  const [lookupCode, setLookupCode] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    student: {
      id: string;
      fullName: string;
      studentCode: string;
      grade: string;
      status: Student['status'];
      branchName: string;
      rewardPoints: number;
    };
    grades: ExamGrade[];
    attendance: AttendanceRecord[];
    certificates: DigitalCertificate[];
    courses: Array<{id: string; title: string; code: string; schedule: string; room: string}>;
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      title: string;
      amount: number;
      dueDate: string;
      status: Invoice['status'];
    }>;
  } | null>(null);

  const loadPortal = useCallback(async () => {
    const hasCache = Boolean(readCachedPublicPortal());
    if (!hasCache) {
      setLoading(true);
    }
    setLoadError('');
    try {
      const payload = await api.getPublicPortal();
      setPortal(payload);
      setAdmBranchId((prev) => prev || payload.branches[0]?.id || '');
      try {
        window.localStorage.setItem(PUBLIC_PORTAL_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
    } catch (err) {
      if (!hasCache) {
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل بوابة الطلاب والزوار.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  // Live SSE sync across devices whenever platform admin publishes updates
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/events');
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as {type?: string};
        if (msg.type === 'sync' || msg.type === 'db-sync') {
          void loadPortal();
        }
      } catch {
        // ignore malformed heartbeat/event
      }
    };
    return () => {
      es.close();
    };
  }, [loadPortal]);

  const branchNameById = useMemo(
    () => new Map((portal?.branches ?? []).map((b) => [b.id, b.name])),
    [portal?.branches],
  );

  const courseNameById = useMemo(
    () => new Map((portal?.courses ?? []).map((c) => [c.id, c.title])),
    [portal?.courses],
  );

  const filteredCurriculum = useMemo(() => {
    const items = portal?.curriculumLessons ?? [];
    const q = lessonSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (branchFilter !== 'all' && item.branchId !== branchFilter) return false;
      const effectiveType: CurriculumMaterialType = item.materialType ?? 'lesson';
      if (typeFilter !== 'all' && effectiveType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.grade.toLowerCase().includes(q) ||
        (courseNameById.get(item.courseId) ?? '').toLowerCase().includes(q)
      );
    });
  }, [portal?.curriculumLessons, lessonSearch, branchFilter, typeFilter, courseNameById]);

  const filteredStudio = useMemo(() => {
    const items = portal?.studioLessons ?? [];
    const q = lessonSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (branchFilter !== 'all' && item.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitleText.toLowerCase().includes(q) ||
        item.unitTitle.toLowerCase().includes(q)
      );
    });
  }, [portal?.studioLessons, lessonSearch, branchFilter]);

  async function handleAskTutor(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQaLesson || !tutorQuestion.trim()) return;
    setTutorLoading(true);
    setTutorError('');
    try {
      const res = await api.askPublicTutor({
        lessonId: activeQaLesson.id,
        question: tutorQuestion.trim(),
        mode: tutorMode,
        level: 'simple',
        language: activeLanguage.code === 'en' ? 'en' : 'ar',
      });
      setTutorReply(res.reply);
    } catch (err) {
      setTutorError(err instanceof Error ? err.message : 'تعذر الاتصال بالمدرس الذكي.');
    } finally {
      setTutorLoading(false);
    }
  }

  async function handleAdmissionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdmError('');
    setAdmSubmitting(true);
    try {
      const res = await api.submitPublicAdmission({
        fullName: admFullName.trim(),
        branchId: admBranchId || portal?.branches[0]?.id || '',
        grade: admGrade.trim(),
        birthDate: admBirthDate || undefined,
        guardianName: admGuardianName.trim(),
        guardianPhone: admGuardianPhone.trim(),
        notes: admNotes.trim() || undefined,
      });
      setAdmReceipt({
        receiptNumber: res.receiptNumber,
        branchName: res.branchName,
        submittedAt: res.submittedAt,
        studentName: admFullName.trim(),
      });
      setAdmFullName('');
      setAdmBirthDate('');
      setAdmGuardianName('');
      setAdmGuardianPhone('');
      setAdmNotes('');
    } catch (err) {
      setAdmError(err instanceof Error ? err.message : 'تعذر إرسال طلب التسجيل.');
    } finally {
      setAdmSubmitting(false);
    }
  }

  async function handleStudentLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupError('');
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const res = await api.lookupPublicStudent({
        studentCode: lookupCode.trim(),
        guardianPhone: lookupPhone.trim(),
      });
      setLookupResult(res);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'تعذر العثور على سجل الطالب.');
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <div className="min-h-screen theme-canvas flex flex-col">
      {/* Isolated Public Portal Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm safe-top">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg theme-sidebar text-white shadow-sm">
              <GraduationCap className="h-5 w-5 text-teal-300" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-base font-bold text-slate-900 truncate">
                {portal?.companyName ?? t('portal.title', 'البوابة التعليمية للطلاب وأولياء الأمور')}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                {t('portal.subtitle', 'بوابة الزبائن والطلاب · التقديم، الدروس والملازم والشروحات، واستعلام ولي الأمر')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PreferencesToolbar compact={true} />
            <PWAInstallHeaderButton onOpenQrModal={onOpenQrInstaller} />
            <button
              type="button"
              onClick={() => void loadPortal()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title={t('header.refresh', 'تحديث المحتوى')}
              aria-label={t('header.refresh', 'تحديث المحتوى')}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">{t('header.refresh', 'تحديث')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex h-9 sm:h-auto items-center gap-1.5 rounded-md bg-[#0b1736] px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-blue-950 whitespace-nowrap"
            >
              {ownerInitialized ? <KeyRound className="h-3.5 w-3.5 text-teal-300 shrink-0" /> : <ShieldCheck className="h-3.5 w-3.5 text-amber-300 shrink-0" />}
              <span className="hidden sm:inline">{ownerInitialized ? t('portal.admin_login', 'دخول الإدارة والكادر') : 'تفعيل مالك المنصة'}</span>
              <span className="sm:hidden text-[11px]">{ownerInitialized ? (activeLanguage.dir === 'rtl' ? 'دخول' : 'Login') : (activeLanguage.dir === 'rtl' ? 'تفعيل' : 'Setup')}</span>
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="border-t border-slate-100 bg-slate-50/80">
          <div className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 py-2 sm:px-6">
            {(
              [
                {key: 'lessons', label: t('portal.tab.lessons', 'الدروس والملازم والشروحات'), icon: BookOpen},
                {key: 'admissions', label: t('portal.tab.admissions', 'التقديم وتسجيل طالب جديد'), icon: UserPlus},
                {key: 'lookup', label: t('portal.tab.lookup', 'استعلام ولي الأمر والطالب'), icon: Search},
                {key: 'schools', label: t('portal.tab.schools', 'المدارس المعتمدة والتعاميم'), icon: Building2},
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Public Viewport */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 space-y-6">
        {/* Security Isolation Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-white px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <Lock className="h-4 w-4 text-blue-700 shrink-0" />
            <span>
              هذه البوابة مخصصة للزبائن والطلاب وأولياء الأمور ومعزولة كلياً عن بيانات الإدارة والمالية والرواتب.
            </span>
          </div>
          <span className="font-mono-nums text-[11px] font-semibold text-teal-700">
            العام الدراسي {portal?.academicYear ?? '2025 - 2026'}
          </span>
        </div>

        {loadError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            {loadError}
          </div>
        )}

        {/* TAB 1: Lessons, Study Guides (Malazem), Explanations & Q&A */}
        {activeTab === 'lessons' && (
          <div className="space-y-5">
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="ابحث في الدروس، الملازم، الشروحات، أو المادة..."
                    className="w-full rounded-md border border-slate-300 bg-white py-2 ps-9 pe-3 text-xs focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    aria-label="تصفية حسب المدرسة"
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                  >
                    <option value="all">جميع المدارس والفروع</option>
                    {(portal?.branches ?? []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {(
                  [
                    ['all', 'الكل'],
                    ['lesson', 'الدروس المنهجية'],
                    ['malzama', 'الملازم الدراسية'],
                    ['explanation', 'الشروحات المفصلة'],
                    ['qa', 'أسئلة وأجوبة'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      typeFilter === key
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCurriculum.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                لا توجد دروس أو ملازم مطابقة حالياً للبحث المحدد.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filteredCurriculum.map((lesson) => {
                  const mType: CurriculumMaterialType = lesson.materialType ?? 'lesson';
                  const safeLink = safeExternalHref(lesson.attachmentUrl);
                  return (
                    <article
                      key={lesson.id}
                      className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                            <FileText className="h-3 w-3" />
                            <span>{MATERIAL_TYPE_LABEL[mType]}</span>
                          </span>
                          <span className="font-mono-nums text-[11px] text-slate-500">
                            {lesson.grade} · {lesson.createdAt}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{lesson.title}</h3>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {branchNameById.get(lesson.branchId) ?? 'المدرسة'} ·{' '}
                            {courseNameById.get(lesson.courseId) ?? 'المنهج العام'} · إعداد:{' '}
                            {lesson.approvedBy}
                          </p>
                        </div>

                        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                          {lesson.content}
                        </p>

                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>فتح مرفق الملزمة / الملف</span>
                          </a>
                        )}

                        {lesson.qaItems && lesson.qaItems.length > 0 && (
                          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                              <HelpCircle className="h-3.5 w-3.5 text-blue-700" />
                              <span>الأسئلة والأجوبة المعتمدة ({lesson.qaItems.length})</span>
                            </p>
                            <div className="space-y-2">
                              {lesson.qaItems.map((qa) => (
                                <div key={qa.id} className="rounded border border-slate-200 bg-white p-2.5 text-xs">
                                  <p className="font-bold text-slate-900">س: {qa.question}</p>
                                  <p className="mt-1 text-slate-700">ج: {qa.answer}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-slate-100 pt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveQaLesson(lesson);
                            setTutorReply('');
                            setTutorError('');
                            setTutorQuestion('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                        >
                          <Bot className="h-3.5 w-3.5" />
                          <span>اسأل المدرس الذكي حول هذا الدرس</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Free Public Studio Lessons */}
            {filteredStudio.length > 0 && (
              <section className="space-y-3 pt-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-700" />
                  <span>شروحات استوديو الدروس المجانية للطلاب</span>
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredStudio.map((st) => (
                    <div
                      key={st.id}
                      className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-teal-700">
                            {st.unitTitle} · {st.chapterTitle}
                          </p>
                          <h4 className="mt-0.5 text-sm font-bold text-slate-900">{st.title}</h4>
                          <p className="text-slate-500">
                            {st.teacherName} · المدة {st.durationLabel}
                          </p>
                        </div>
                        <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-bold text-teal-800">
                          مجاني
                        </span>
                      </div>
                      {st.audioSummaryScript && (
                        <p className="rounded-md bg-slate-50 p-3 text-slate-700 leading-relaxed">
                          {st.audioSummaryScript}
                        </p>
                      )}
                      {st.slides.length > 0 && (
                        <div className="space-y-1.5">
                          {st.slides.slice(0, 3).map((sl, idx) => (
                            <div key={idx} className="rounded border border-slate-100 bg-slate-50/70 p-2.5">
                              <p className="font-bold text-slate-800">{sl.heading}</p>
                              <ul className="mt-1 list-disc ps-4 text-slate-600 space-y-0.5">
                                {sl.bullets.map((b, i) => (
                                  <li key={i}>{b}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Inline Smart Tutor Q&A Drawer/Card when lesson selected */}
            {activeQaLesson && (
              <div className="rounded-lg border-2 border-blue-600 bg-white p-5 shadow-md space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-blue-700" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        المدرس الذكي — {activeQaLesson.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        اطرح أي سؤال حول الدرس أو الملزمة للحصول على شرح مبسط فوري
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveQaLesson(null)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    إغلاق
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['explain', 'شرح مبسط'],
                      ['mindmap', 'خريطة مفاهيم'],
                      ['practice', 'أسئلة تدريبية'],
                    ] as const
                  ).map(([mKey, mLabel]) => (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => setTutorMode(mKey)}
                      className={`rounded px-3 py-1.5 text-xs font-semibold ${
                        tutorMode === mKey
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {mLabel}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAskTutor} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={tutorQuestion}
                    onChange={(e) => setTutorQuestion(e.target.value)}
                    placeholder="اكتب سؤالك هنا للطالب..."
                    className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={tutorLoading}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{tutorLoading ? 'جاري الشرح...' : 'احصل على الإجابة'}</span>
                  </button>
                </form>

                {tutorError && (
                  <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {tutorError}
                  </p>
                )}

                {tutorReply && (
                  <div className="rounded-md border border-teal-200 bg-teal-50/60 p-4 text-xs leading-relaxed whitespace-pre-line text-slate-800">
                    {tutorReply}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Public Student Admission Registration */}
        {activeTab === 'admissions' && (
          <div className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                استمارة التقديم وتسجيل طالب جديد (للزبائن وأولياء الأمور)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                يصل طلبك فوراً لإدارة المدرسة المختارة للمراجعة والاعتماد وإصدار الرقم الأكاديمي للطالب
              </p>
            </div>

            {admReceipt && (
              <div className="rounded-lg border border-teal-300 bg-teal-50 p-4 space-y-1.5 text-xs text-teal-900">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 className="h-4 w-4 text-teal-700" />
                  <span>تم استلام طلب التسجيل بنجاح</span>
                </div>
                <p>
                  رقم وصل التقديم:{' '}
                  <span className="font-mono-nums font-bold">{admReceipt.receiptNumber}</span>
                </p>
                <p>
                  الطالب: <strong>{admReceipt.studentName}</strong> · المدرسة:{' '}
                  <strong>{admReceipt.branchName}</strong>
                </p>
                <p className="font-mono-nums text-[11px] text-teal-700">
                  تاريخ التقديم: {admReceipt.submittedAt}
                </p>
              </div>
            )}

            {admError && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {admError}
              </p>
            )}

            <form onSubmit={handleAdmissionSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">المدرسة / الفرع *</label>
                  <select
                    required
                    value={admBranchId}
                    onChange={(e) => setAdmBranchId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {(portal?.branches ?? []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.city})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">اسم الطالب الكامل *</label>
                  <input
                    type="text"
                    required
                    value={admFullName}
                    onChange={(e) => setAdmFullName(e.target.value)}
                    placeholder="الاسم الثلاثي للطالب"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">الصف / المرحلة المطلوبة *</label>
                  <input
                    type="text"
                    required
                    value={admGrade}
                    onChange={(e) => setAdmGrade(e.target.value)}
                    placeholder="مثال: الأول الثانوي"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">تاريخ الميلاد (اختياري)</label>
                  <input
                    type="date"
                    value={admBirthDate}
                    onChange={(e) => setAdmBirthDate(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">اسم ولي الأمر *</label>
                  <input
                    type="text"
                    required
                    value={admGuardianName}
                    onChange={(e) => setAdmGuardianName(e.target.value)}
                    placeholder="اسم الأب أو ولي الأمر"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">رقم جوال ولي الأمر *</label>
                  <input
                    type="tel"
                    required
                    value={admGuardianPhone}
                    onChange={(e) => setAdmGuardianPhone(e.target.value)}
                    placeholder="07xxxxxxxxx أو 05xxxxxxxx"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">ملاحظات إضافية (اختياري)</label>
                <textarea
                  rows={3}
                  value={admNotes}
                  onChange={(e) => setAdmNotes(e.target.value)}
                  placeholder="المدرسة السابقة أو احتياجات النقل..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={admSubmitting}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{admSubmitting ? 'جاري إرسال الطلب...' : 'تقديم طلب التسجيل'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 3: Parent & Student Protected Single-Record Lookup */}
        {activeTab === 'lookup' && (
          <div className="space-y-5">
            <div className="mx-auto max-w-2xl rounded-lg border border-slate-200 bg-white p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  استعلام ولي الأمر والطالب (دخول آمن برمز الطالب وهاتف ولي الأمر)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  يعرض درجات الطالب، سجلات الحضور، المواد الدراسية، الشهادات، والرسوم لهذا الطالب فقط
                </p>
              </div>

              {lookupError && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {lookupError}
                </p>
              )}

              <form onSubmit={handleStudentLookup} className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">الرمز الأكاديمي للطالب</label>
                  <input
                    type="text"
                    required
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="مثال: STD-2601"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">رقم هاتف ولي الأمر</label>
                  <input
                    type="tel"
                    required
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    placeholder="أدخل الرقم المسجل"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-mono-nums"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{lookupLoading ? 'جاري التحقق...' : 'عرض سجل الطالب'}</span>
                  </button>
                </div>
              </form>
            </div>

            {lookupResult && (
              <div className="mx-auto max-w-4xl space-y-4">
                <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{lookupResult.student.fullName}</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      <span className="font-mono-nums font-bold text-blue-800">
                        {lookupResult.student.studentCode}
                      </span>{' '}
                      · {lookupResult.student.grade} · {lookupResult.student.branchName}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="rounded border border-teal-200 bg-teal-50 px-3 py-1 font-bold text-teal-800">
                      {STUDENT_STATUS_LABEL[lookupResult.student.status]}
                    </span>
                    <span className="rounded border border-amber-200 bg-amber-50 px-3 py-1 font-mono-nums font-bold text-amber-800">
                      {lookupResult.student.rewardPoints} نقطة تميز
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Grades */}
                  <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-blue-700" />
                      <span>النتائج والدرجات ({lookupResult.grades.length})</span>
                    </h4>
                    {lookupResult.grades.length === 0 ? (
                      <p className="text-xs text-slate-500">لا توجد درجات مرصودة حالياً.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {lookupResult.grades.map((g) => {
                          const r = getGradeRating(g.score, g.maxScore);
                          return (
                            <div key={g.id} className="flex items-center justify-between py-2.5">
                              <div>
                                <p className="font-semibold text-slate-900">{g.examTitle}</p>
                                <p className="text-[11px] text-slate-500">
                                  {courseNameById.get(g.courseId) ?? g.courseId} · {g.examDate}
                                </p>
                              </div>
                              <div className="text-end">
                                <p className="font-mono-nums font-bold text-slate-900">
                                  {g.score} / {g.maxScore}
                                </p>
                                <p className={`text-[11px] font-semibold ${r.tone}`}>{r.label}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Attendance & Invoices */}
                  <div className="space-y-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <CalendarCheck className="h-4 w-4 text-teal-700" />
                        <span>ملخص الحضور اليومي</span>
                      </h4>
                      <p className="font-mono-nums text-slate-700">
                        أيام الحضور:{' '}
                        <strong>
                          {lookupResult.attendance.filter((a) => a.status === 'present').length}
                        </strong>{' '}
                        من أصل <strong>{lookupResult.attendance.length}</strong> يوم مسجل
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-xs">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Receipt className="h-4 w-4 text-blue-700" />
                        <span>حالة الأقساط والفواتير</span>
                      </h4>
                      {lookupResult.invoices.length === 0 ? (
                        <p className="text-slate-500">لا توجد فواتير مسجلة.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {lookupResult.invoices.map((inv) => (
                            <div key={inv.id} className="flex items-center justify-between py-2">
                              <div>
                                <p className="font-semibold text-slate-900">{inv.title}</p>
                                <p className="font-mono-nums text-[11px] text-slate-500">
                                  {inv.invoiceNumber} · {inv.dueDate}
                                </p>
                              </div>
                              <div className="text-end">
                                <p className="font-mono-nums font-bold text-slate-900">
                                  {formatCurrency(inv.amount)}
                                </p>
                                <p className="text-[11px] font-semibold text-blue-800">
                                  {INVOICE_STATUS_LABEL[inv.status]}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Public Schools Directory & General Announcements */}
        {activeTab === 'schools' && (
          <div className="space-y-6">
            <section className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">المدارس والفروع المعتمدة</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {(portal?.branches ?? []).map((branch) => (
                  <div
                    key={branch.id}
                    className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{branch.name}</span>
                      {branch.schoolCode && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono-nums text-[10px] font-bold text-slate-700">
                          {branch.schoolCode}
                        </span>
                      )}
                    </div>
                    <p className="text-blue-700 font-semibold">
                      {branch.city} {branch.country ? `— ${branch.country}` : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAdmBranchId(branch.id);
                        setActiveTab('admissions');
                      }}
                      className="mt-2 w-full rounded border border-blue-200 bg-blue-50 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                    >
                      التقديم في هذه المدرسة
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-blue-700" />
                <span>التعاميم والإعلانات العامة</span>
              </h2>
              {(portal?.announcements ?? []).length === 0 ? (
                <p className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">
                  لا توجد تعاميم عامة منشورة حالياً.
                </p>
              ) : (
                <div className="space-y-3">
                  {(portal?.announcements ?? []).map((ann) => (
                    <div
                      key={ann.id}
                      className="rounded-lg border border-slate-200 bg-white p-4 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-sm text-slate-900">{ann.title}</h3>
                        <span className="font-mono-nums text-[11px] text-slate-500">
                          {ann.createdAt}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{ann.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>{portal?.companyName ?? 'المنظومة التعليمية الذكية'}</span>
          {portal?.supportPhone && (
            <span className="inline-flex items-center gap-1 font-mono-nums">
              <Phone className="h-3.5 w-3.5" />
              <span>{portal.supportPhone}</span>
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}

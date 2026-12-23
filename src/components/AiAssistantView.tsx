import {
  AlertTriangle,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  FileText,
  GraduationCap,
  Mic,
  PhoneForwarded,
  Plus,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {api, QUESTION_TYPE_LABEL, USER_ROLE_LABEL, VIRTUAL_AGENT_META} from '../lib/api.ts';
import type {
  CurriculumLesson,
  ExamQuestion,
  OnlineExam,
  QuestionType,
  SchoolDatabase,
  UserRole,
  VirtualAgentRole,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface AiAssistantViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  activeRole?: UserRole;
  onSaveGeneratedExam: (payload: Omit<OnlineExam, 'id' | 'createdAt'>) => Promise<void>;
  onCreateCurriculumLesson: (payload: Omit<CurriculumLesson, 'id' | 'createdAt'>) => Promise<void>;
  onRefreshData?: () => Promise<void>;
}

type AiTab = 'tutor' | 'assistant' | 'student_plan' | 'exam_gen' | 'summary';

export function AiAssistantView({
  data,
  selectedBranchId,
  activeRole = 'super_admin',
  onSaveGeneratedExam,
  onCreateCurriculumLesson,
  onRefreshData,
}: AiAssistantViewProps) {
  const [activeTab, setActiveTab] = useState<AiTab>('assistant');

  // --- Module #2: Grounded Curriculum AI Tutor State ---
  const approvedLessons = useMemo(
    () =>
      selectedBranchId === 'all'
        ? (data.curriculumLessons ?? [])
        : (data.curriculumLessons ?? []).filter((l) => l.branchId === selectedBranchId),
    [data.curriculumLessons, selectedBranchId],
  );
  const [selectedLessonId, setSelectedLessonId] = useState(approvedLessons[0]?.id ?? '');
  const [tutorStudentId, setTutorStudentId] = useState(data.students[0]?.id ?? '');
  const [tutorLevel, setTutorLevel] = useState<'simple' | 'standard' | 'advanced'>('standard');
  const [tutorLang, setTutorLang] = useState<'ar' | 'en'>('ar');
  const [tutorMode, setTutorMode] = useState<'explain' | 'mindmap' | 'practice'>('explain');
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorChat, setTutorChat] = useState<Array<{sender: 'student' | 'tutor'; text: string}>>([]);
  const [tutorLoading, setTutorLoading] = useState(false);

  // Add Approved Curriculum Lesson Modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonCourseId, setNewLessonCourseId] = useState(data.courses[0]?.id ?? '');
  const [newLessonApprovedBy, setNewLessonApprovedBy] = useState(
    data.teachers[0]?.fullName ?? 'المعلم المعتمد',
  );
  const [newLessonContent, setNewLessonContent] = useState('');
  const [savingLesson, setSavingLesson] = useState(false);

  // Virtual AI Staff Team & Role Q&A State
  const [role, setRole] = useState<UserRole>(activeRole);
  const [agentRole, setAgentRole] = useState<VirtualAgentRole>('smart_principal');
  const [contextStudentId, setContextStudentId] = useState<string>('');
  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<
    Array<{sender: 'user' | 'ai'; text: string; conversationId?: string; promptText?: string}>
  >([]);
  const [asking, setAsking] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [escalationSuccess, setEscalationSuccess] = useState('');

  useEffect(() => {
    setRole(activeRole);
  }, [activeRole]);

  // Student Diagnostic & Evaluation State (#4)
  const [diagStudentId, setDiagStudentId] = useState(data.students[0]?.id ?? '');
  const [diagResult, setDiagResult] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  // Exam Generator State
  const [topic, setTopic] = useState('المعادلات التفاضلية وتطبيقاتها');
  const [grade, setGrade] = useState('الثاني الثانوي');
  const [courseId, setCourseId] = useState(data.courses[0]?.id ?? '');
  const [questionCount, setQuestionCount] = useState('4');
  const [examDifficulty, setExamDifficulty] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
  const [examSourceText, setExamSourceText] = useState('');
  const [examTypes, setExamTypes] = useState<QuestionType[]>(['mcq', 'true_false', 'fill_blank', 'essay']);
  const [generatedQuestions, setGeneratedQuestions] = useState<ExamQuestion[]>([]);
  const [generatingExam, setGeneratingExam] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [savedExamNotice, setSavedExamNotice] = useState(false);

  // Summary State
  const [summaryText, setSummaryText] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);

  const activeLesson =
    approvedLessons.find((l) => l.id === selectedLessonId) ?? approvedLessons[0] ?? null;

  const courseNameById = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c.title])),
    [data.courses],
  );

  // Module #4 Smart Evaluation Metrics for selected student
  const diagStudentGrades = useMemo(
    () => data.grades.filter((g) => g.studentId === diagStudentId),
    [data.grades, diagStudentId],
  );

  function startVoiceDictation(target: 'assistant' | 'tutor') {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('المتصفح الحالي لا يدعم تحويل الكلام إلى نص، يمكنك الكتابة مباشرة.');
      return;
    }
    setError('');
    setListening(true);
    const recognition = new SpeechRec();
    recognition.lang = tutorLang === 'en' && target === 'tutor' ? 'en-US' : 'ar-SA';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) {
        if (target === 'tutor') {
          setTutorQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        } else {
          setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  function speakText(text: string, lang: 'ar' | 'en' = 'ar') {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'en' ? 'en-US' : 'ar-SA';
    window.speechSynthesis.speak(utter);
  }

  async function handleTutorSend(e: React.FormEvent, overridePrompt?: string) {
    e.preventDefault();
    const q = (overridePrompt ?? tutorQuestion).trim();
    if (!q || !activeLesson) return;
    setError('');
    if (!overridePrompt) setTutorQuestion('');
    setTutorChat((prev) => [...prev, {sender: 'student', text: q}]);
    setTutorLoading(true);
    try {
      const res = await api.aiTutor({
        lessonId: activeLesson.id,
        studentId: tutorStudentId || undefined,
        question: q,
        level: tutorLevel,
        language: tutorLang,
        mode: tutorMode,
      });
      setTutorChat((prev) => [...prev, {sender: 'tutor', text: res.reply}]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الاتصال بالمدرس الخصوصي الذكي.');
    } finally {
      setTutorLoading(false);
    }
  }

  async function handleSaveApprovedLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!newLessonTitle.trim() || !newLessonContent.trim() || !newLessonCourseId) return;
    setSavingLesson(true);
    try {
      const course = data.courses.find((c) => c.id === newLessonCourseId);
      await onCreateCurriculumLesson({
        branchId: course?.branchId ?? data.branches[0]?.id ?? 'br-1',
        courseId: newLessonCourseId,
        grade: course?.grade ?? 'الثاني الثانوي',
        title: newLessonTitle.trim(),
        approvedBy: newLessonApprovedBy.trim() || 'المعلم المعتمد',
        content: newLessonContent.trim(),
      });
      setLessonModalOpen(false);
      setNewLessonTitle('');
      setNewLessonContent('');
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setError('');
    setEscalationSuccess('');
    const currentQ = question.trim();
    setQuestion('');
    setChatHistory((prev) => [...prev, {sender: 'user', text: currentQ}]);
    setAsking(true);
    try {
      const res = await api.aiAsk({
        role,
        branchId: selectedBranchId,
        question: currentQ,
        studentId: contextStudentId || undefined,
        agentRole,
      });
      setChatHistory((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.answer,
          conversationId: res.conversationLog?.id,
          promptText: currentQ,
        },
      ]);
      if (onRefreshData) {
        void onRefreshData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الحصول على إجابة المساعد الذكي.');
    } finally {
      setAsking(false);
    }
  }

  async function handleEscalateToHuman(promptText: string, conversationId?: string) {
    const cleanText = promptText.trim() || question.trim();
    if (!cleanText) {
      setError('اكتب استفساراً أو اطرح سؤالاً أولاً لتحويله إلى الموظف البشري.');
      return;
    }
    setError('');
    setEscalationSuccess('');
    setEscalating(true);
    try {
      await api.aiEscalate({
        branchId: selectedBranchId,
        agentRole,
        userRole: role,
        question: cleanText,
        senderName: USER_ROLE_LABEL[role],
        conversationId,
      });
      setEscalationSuccess(
        `تم تحويل الطلب إلى الكادر البشري المختص (${VIRTUAL_AGENT_META[agentRole].title}) وإدراج مهمة متابعة في قسم التواصل والإدارة.`,
      );
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تصعيد الطلب إلى الكادر البشري.');
    } finally {
      setEscalating(false);
    }
  }

  async function handleAnalyzeStudent() {
    if (!diagStudentId) return;
    setError('');
    setAnalyzing(true);
    try {
      const res = await api.aiAnalyzeStudent(diagStudentId);
      setDiagResult(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحليل مستوى الطالب.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerateQuestions(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSavedExamNotice(false);
    setGeneratingExam(true);
    try {
      const res = await api.aiGenerateQuestions({
        topic,
        grade,
        count: Number(questionCount) || 4,
        difficulty: examDifficulty,
        sourceText: examSourceText.trim() || undefined,
        questionTypes: examTypes,
      });
      setGeneratedQuestions(res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر توليد أسئلة الامتحان.');
    } finally {
      setGeneratingExam(false);
    }
  }

  async function handleImportExam() {
    if (generatedQuestions.length === 0 || !courseId) return;
    const course = data.courses.find((c) => c.id === courseId);
    setSavingExam(true);
    setError('');
    try {
      await onSaveGeneratedExam({
        title: `اختبار ذكي: ${topic}`,
        courseId,
        branchId: course?.branchId ?? data.branches[0]?.id ?? 'br-1',
        durationMinutes: generatedQuestions.length * 4,
        randomize: true,
        questions: generatedQuestions,
      });
      setSavedExamNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الاختبار الإلكتروني.');
    } finally {
      setSavingExam(false);
    }
  }

  async function handleSummarize() {
    setError('');
    setSummarizing(true);
    try {
      const res = await api.aiSummarizeReport(selectedBranchId);
      setSummaryText(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تلخيص التقرير التنفيذي.');
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            المدرس الخصوصي الذكي والتحليلات التربوية
          </h2>
          <p className="text-xs text-slate-500">
            مدرس خصوصي مقيد بالمحتوى المعتمد (عربي/إنجليزي)، التقييم الذكي وتطور الدرجات، وتوليد الاختبارات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {(
            [
              ['tutor', 'المدرس الخصوصي المعتمد'],
              ['student_plan', 'التقييم الذكي للطلاب'],
              ['assistant', 'المساعد الإداري'],
              ['exam_gen', 'توليد الامتحانات'],
              ['summary', 'ملخص التقارير'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveTab(key);
                setError('');
              }}
              className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Tab 0: Curriculum-Grounded AI Tutor (#2) */}
      {activeTab === 'tutor' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">إعدادات المنهج المعتمد</h3>
              <button
                type="button"
                onClick={() => setLessonModalOpen(true)}
                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
              >
                <Plus className="h-3 w-3" />
                <span>اعتماد درس</span>
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                الدرس المعتمد (مصدر الشرح الوحيد)
              </label>
              <select
                value={activeLesson?.id ?? ''}
                onChange={(e) => setSelectedLessonId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                {approvedLessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.title} ({lesson.grade})
                  </option>
                ))}
              </select>
              {activeLesson && (
                <p className="mt-1.5 text-[11px] text-teal-700 font-semibold">
                  معتمد من: {activeLesson.approvedBy}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">حساب الطالب</label>
              <select
                value={tutorStudentId}
                onChange={(e) => setTutorStudentId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              >
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} — {s.grade}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">مستوى الفهم</label>
                <select
                  value={tutorLevel}
                  onChange={(e) =>
                    setTutorLevel(e.target.value as 'simple' | 'standard' | 'advanced')
                  }
                  className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="simple">مبسط (تدريجي)</option>
                  <option value="standard">قياسي (منهجي)</option>
                  <option value="advanced">متقدم (تحديات)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">لغة الشرح</label>
                <select
                  value={tutorLang}
                  onChange={(e) => setTutorLang(e.target.value as 'ar' | 'en')}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">نمط التعلم</label>
              <div className="grid grid-cols-3 gap-1 rounded border border-slate-200 bg-slate-50 p-1 text-[11px]">
                {(
                  [
                    ['explain', 'شرح وتبسيط'],
                    ['mindmap', 'خريطة ذهنية'],
                    ['practice', 'تدريب واختبار'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTutorMode(m)}
                    className={`rounded py-1.5 font-semibold ${
                      tutorMode === m ? 'bg-blue-700 text-white' : 'text-slate-600'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {activeLesson && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                <p className="mb-1 font-bold text-slate-900">نص المنهج المعتمد:</p>
                <p className="line-clamp-4">{activeLesson.content}</p>
              </div>
            )}
          </div>

          <div className="flex h-[520px] flex-col rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <BookOpenCheck className="h-4 w-4 text-teal-700" />
                <span className="text-sm font-bold text-slate-900">
                  المدرس الخصوصي الذكي (يلتزم حرفياً بالمحتوى المعتمد)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    setTutorMode('mindmap');
                    void handleTutorSend(e, 'حول هذا الدرس إلى ملخص منظم وخريطة ذهنية متفرعة');
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  خريطة ذهنية
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setTutorMode('practice');
                    void handleTutorSend(e, 'أنشئ لي 3 أسئلة تدريبية متدرجة من الدرس مع التوضيح');
                  }}
                  className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
                >
                  تدريبات فورية
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {tutorChat.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
                  <Sparkles className="mb-2 h-6 w-6 text-teal-600" />
                  <p className="font-semibold text-slate-800">
                    اسأل مدرسك الخصوصي عن أي نقطة في الدرس المعتمد
                  </p>
                  <p className="mt-1 max-w-md">
                    لا يقدم المدرس إجابات عشوائية خارج المنهج، بل يعتمد على النص الذي رفعه المعلم ويشرح بالمستوى واللغة التي تختارها.
                  </p>
                </div>
              ) : (
                tutorChat.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'student'
                        ? 'mr-12 bg-blue-700 text-white'
                        : 'ml-12 border border-slate-200 bg-slate-50 text-slate-900'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.sender === 'tutor' && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.text, tutorLang)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>استماع صوتي للشرح</span>
                      </button>
                    )}
                  </div>
                ))
              )}
              {tutorLoading && (
                <div className="ml-12 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  جاري مراجعة المنهج المعتمد وصياغة الشرح...
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-slate-50/70 px-3 pt-2.5 pb-1.5">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: 'لخّص الدرس في نقاط',
                    prompt: 'لخّص هذا الدرس المعتمد في نقاط مركزة وواضحة للمراجعة السريعة.',
                  },
                  {
                    label: 'أعطني مثالاً تطبيقياً مبسطاً',
                    prompt: 'اشرح الفكرة الرئيسية في هذا الدرس بمثال تطبيقي مبسط خطوة بخطوة.',
                  },
                  {
                    label: 'اختبرني في الفكرة الرئيسية',
                    prompt: 'اطرح عليّ سؤالاً تدريبياً في أهم نقطة في الدرس ثم قيّم فهمي.',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={tutorLoading || !activeLesson}
                    onClick={(e) => void handleTutorSend(e, chip.prompt)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800 disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <form onSubmit={(e) => void handleTutorSend(e)} className="flex items-center gap-2 pb-1.5">
                <button
                  type="button"
                  onClick={() => startVoiceDictation('tutor')}
                  className={`rounded-md border p-2.5 ${
                    listening
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="سؤال صوتي"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={tutorQuestion}
                  onChange={(e) => setTutorQuestion(e.target.value)}
                  placeholder={
                    tutorLang === 'en'
                      ? 'Ask about the approved lesson...'
                      : 'اسأل عن الدرس المعتمد أو اطلب تبسيطه بمثال...'
                  }
                  className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={tutorLoading || !tutorQuestion.trim() || !activeLesson}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>اسأل</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Tab 1: 9-Agent Virtual AI Staff Team + Escalation + Oversight Log */}
      {activeTab === 'assistant' && (
        <div className="space-y-5">
          {/* 9 Virtual AI Staff Role Cards */}
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  فريق الكادر الذكي المتخصص (9 أدوار افتراضية مساندة)
                </h3>
                <p className="text-[11px] text-slate-500">
                  اختر العضو الذكي المختص باستفسارك؛ يعمل ضمن صلاحيات المدرسة دون أي اعتماد تلقائي لدرجات أو عقوبات
                </p>
              </div>
              <span className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-900">
                النشط: {VIRTUAL_AGENT_META[agentRole].title}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {(Object.keys(VIRTUAL_AGENT_META) as VirtualAgentRole[]).map((aKey) => {
                const meta = VIRTUAL_AGENT_META[aKey];
                const isSelected = agentRole === aKey;
                return (
                  <button
                    key={aKey}
                    type="button"
                    onClick={() => {
                      setAgentRole(aKey);
                      setQuestion(meta.sampleQuestion);
                    }}
                    className={`rounded-md border p-2.5 text-start transition-colors ${
                      isSelected
                        ? 'border-blue-700 bg-blue-50/90 text-blue-950'
                        : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-blue-300 hover:bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold">{meta.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">{meta.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
              <h3 className="text-sm font-bold text-slate-900">نطاق وصلاحية الاستشارة</h3>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">دور السائل</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-medium focus:border-blue-600 focus:outline-none"
                >
                  {(Object.keys(USER_ROLE_LABEL) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      {USER_ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ربط بطالب محدد (اختياري)
                </label>
                <select
                  value={contextStudentId}
                  onChange={(e) => setContextStudentId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-medium focus:border-blue-600 focus:outline-none"
                >
                  <option value="">بدون تحديد طالب</option>
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.grade})
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900 leading-relaxed">
                <strong>ضوابط الأمان التربوي:</strong> الكادر الذكي للقراءة والاستشارة والمساعدة فقط، ولا يملك صلاحية اعتماد الدرجات النهائية أو اتخاذ عقوبة أو كشف بيانات مدرسة أخرى.
              </div>

              <button
                type="button"
                disabled={escalating}
                onClick={() => void handleEscalateToHuman(chatHistory.at(-1)?.promptText ?? question)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <PhoneForwarded className="h-3.5 w-3.5" />
                <span>{escalating ? 'جاري التحويل...' : 'تحويل الاستفسار لموظف بشري'}</span>
              </button>
            </div>

            <div className="flex h-[500px] flex-col rounded-lg border border-slate-200 bg-white lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-blue-700" />
                  <span className="text-sm font-bold text-slate-900">
                    {VIRTUAL_AGENT_META[agentRole].title} — صلاحية: {USER_ROLE_LABEL[role]}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500">
                  النطاق: {selectedBranchId === 'all' ? 'المدارس المتاحة' : (data.branches.find((b) => b.id === selectedBranchId)?.name ?? 'المدرسة')}
                </span>
              </div>

              {escalationSuccess && (
                <div className="mx-5 mt-3 flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{escalationSuccess}</span>
                </div>
              )}

              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {chatHistory.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
                    <Sparkles className="mb-2 h-6 w-6 text-blue-600" />
                    <p className="font-semibold text-slate-800">
                      تحدث مع {VIRTUAL_AGENT_META[agentRole].title}
                    </p>
                    <p className="mt-1 max-w-md">
                      {VIRTUAL_AGENT_META[agentRole].subtitle}. يتم تسجيل جميع المحادثات في سجل المراجعة للمدير مع إمكانية التصعيد الفوري لموظف بشري.
                    </p>
                  </div>
                ) : (
                  chatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                        msg.sender === 'user'
                          ? 'mr-12 bg-blue-700 text-white'
                          : 'ml-12 border border-slate-200 bg-slate-50 text-slate-900'
                      }`}
                    >
                      <p>{msg.text}</p>
                      {msg.sender === 'ai' && (
                        <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-2">
                          <button
                            type="button"
                            onClick={() => speakText(msg.text, 'ar')}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>قراءة صوتية</span>
                          </button>
                          <button
                            type="button"
                            disabled={escalating}
                            onClick={() =>
                              void handleEscalateToHuman(msg.promptText ?? msg.text, msg.conversationId)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline"
                          >
                            <PhoneForwarded className="h-3 w-3" />
                            <span>تحويل لموظف بشري</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
                {asking && (
                  <div className="ml-12 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    جاري مراجعة البيانات المصرح بها وصياغة رد {VIRTUAL_AGENT_META[agentRole].title}...
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAsk}
                className="flex items-center gap-2 border-t border-slate-200 p-3"
              >
                <button
                  type="button"
                  onClick={() => startVoiceDictation('assistant')}
                  className={`rounded-md border p-2.5 transition-colors ${
                    listening
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  title="إدخال صوتي (تحويل الكلام إلى نص)"
                >
                  <Mic className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={`اكتب سؤالك لـ ${VIRTUAL_AGENT_META[agentRole].title}...`}
                  className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>إرسال</span>
                </button>
              </form>
            </div>
          </div>

          {/* Conversation Oversight Log for Principal & Management */}
          {(activeRole === 'super_admin' || activeRole === 'branch_manager') && (
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h4 className="text-sm font-bold text-slate-900">
                  سجل محادثات الكادر الذكي وإحالات الموظفين (رقابة الإدارة)
                </h4>
                <span className="font-mono-nums text-xs text-slate-500">
                  {(data.aiConversations ?? []).length} سجل
                </span>
              </div>
              {(data.aiConversations ?? []).length === 0 ? (
                <p className="px-5 py-6 text-center text-xs text-slate-500">
                  لم يتم تسجيل محادثات استشارية بعد في هذه المدرسة.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {(data.aiConversations ?? []).slice(0, 8).map((log) => (
                    <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-xs">
                      <div className="space-y-1 max-w-3xl">
                        <p className="font-bold text-slate-900">
                          {VIRTUAL_AGENT_META[log.agentRole]?.title ?? log.agentRole} ←{' '}
                          <span className="text-blue-800">{USER_ROLE_LABEL[log.userRole]}</span>
                        </p>
                        <p className="text-slate-700">السؤال: {log.question}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          ملخص الرد: {log.answerPreview}
                        </p>
                      </div>
                      <div className="text-end shrink-0 space-y-1">
                        <p className="font-mono-nums text-[11px] text-slate-500">{log.createdAt}</p>
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            log.escalatedToHuman
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-teal-200 bg-teal-50 text-teal-800'
                          }`}
                        >
                          {log.escalatedToHuman ? 'محال لموظف بشري' : 'تمت الإجابة آلياً'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Tab 2: Smart Student Evaluation (#4 Previous vs Current + Drop Risk + AI Remedial Plan) */}
      {activeTab === 'student_plan' && (
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex-1 min-w-[240px]">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  اختر الطالب لمقارنة مستواه السابق والحالي واكتشاف التراجع المبكر
                </label>
                <select
                  value={diagStudentId}
                  onChange={(e) => setDiagStudentId(e.target.value)}
                  className="w-full max-w-md rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} — {s.grade}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={analyzing || !diagStudentId}
                onClick={() => void handleAnalyzeStudent()}
                className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <GraduationCap className="h-4 w-4" />
                <span>{analyzing ? 'جاري التحليل الذكي...' : 'توليد برنامج التقوية وتقرير ولي الأمر'}</span>
              </button>
            </div>

            {/* Previous vs Current Score Comparison Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 font-semibold text-slate-600">
                    <th className="px-4 py-2.5">المادة / التقييم</th>
                    <th className="px-4 py-2.5">المستوى السابق</th>
                    <th className="px-4 py-2.5">المستوى الحالي</th>
                    <th className="px-4 py-2.5">الفارق</th>
                    <th className="px-4 py-2.5">مؤشر الخطر / التطور</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {diagStudentGrades.map((g) => {
                    const prev = g.previousScore ?? g.score;
                    const diff = g.score - prev;
                    const isDrop = diff <= -6;
                    return (
                      <tr key={g.id}>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {courseNameById.get(g.courseId) ?? 'مادة'} — {g.examTitle}
                        </td>
                        <td className="px-4 py-2.5 font-mono-nums text-slate-600">
                          {prev}/{g.maxScore}
                        </td>
                        <td className="px-4 py-2.5 font-mono-nums font-bold text-slate-900">
                          {g.score}/{g.maxScore}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-mono-nums font-bold ${
                            diff >= 0 ? 'text-teal-700' : 'text-rose-700'
                          }`}
                        >
                          {diff >= 0 ? `+${diff}` : diff}
                        </td>
                        <td className="px-4 py-2.5 font-semibold">
                          {isDrop ? (
                            <span className="inline-flex items-center gap-1 text-rose-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>تنبيه تراجع — يحتاج تقوية</span>
                            </span>
                          ) : diff > 0 ? (
                            <span className="text-teal-700">تحسن ملحوظ</span>
                          ) : (
                            <span className="text-blue-700">أداء مستقر</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {diagResult ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-xs leading-loose text-slate-800 whitespace-pre-wrap">
                {diagResult}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-slate-500">
                اضغط على زر التحليل لتوليد تشخيص تربوي متكامل وخطة تقوية فردية وتقرير شامل لولي الأمر.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Smart AI Exam Questions Generator (Difficulty + Source Lesson Text + Multi-Type + Model Answers) */}
      {activeTab === 'exam_gen' && (
        <div className="space-y-5">
          <form
            onSubmit={handleGenerateQuestions}
            className="space-y-4 rounded-lg border border-slate-200 bg-white p-5"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">موضوع الدرس / العنوان</label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">الصف الدراسي</label>
                <input
                  type="text"
                  required
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">مستوى الصعوبة</label>
                <select
                  value={examDifficulty}
                  onChange={(e) =>
                    setExamDifficulty(e.target.value as 'easy' | 'medium' | 'hard' | 'mixed')
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-600 focus:outline-none"
                >
                  <option value="mixed">متدرج (سهل + متوسط + صعب)</option>
                  <option value="easy">سهل</option>
                  <option value="medium">متوسط</option>
                  <option value="hard">صعب (تحدي)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">عدد الأسئلة</label>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono-nums focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">أنواع الأسئلة المطلوب تنويعها:</p>
              <div className="flex flex-wrap gap-2">
                {(['mcq', 'true_false', 'fill_blank', 'definition', 'essay', 'math'] as QuestionType[]).map(
                  (qt) => {
                    const checked = examTypes.includes(qt);
                    return (
                      <button
                        key={qt}
                        type="button"
                        onClick={() =>
                          setExamTypes((prev) =>
                            checked
                              ? prev.length > 1
                                ? prev.filter((item) => item !== qt)
                                : prev
                              : [...prev, qt],
                          )
                        }
                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          checked
                            ? 'border-blue-700 bg-blue-50 text-blue-900'
                            : 'border-slate-300 bg-white text-slate-600'
                        }`}
                      >
                        {QUESTION_TYPE_LABEL[qt]}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                نص الدرس / محتوى مستخرج من PDF أو Word (اختياري — لتوليد الأسئلة من الدرس حرفياً)
              </label>
              <textarea
                rows={3}
                value={examSourceText}
                onChange={(e) => setExamSourceText(e.target.value)}
                placeholder="الصق هنا فقرة من الكتاب أو ملخص الدرس ليقوم المساعد الذكي بتوليد أسئلة متنوعة مع الإجابات النموذجية..."
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={generatingExam}
                className="rounded-md bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {generatingExam ? 'جاري التوليد والتوزيع...' : 'توليد الأسئلة والإجابات النموذجية'}
              </button>
            </div>
          </form>

          {generatedQuestions.length > 0 && (
            <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    الأسئلة المولدة للمراجعة ({generatedQuestions.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    يرجى مراجعة الأسئلة والإجابات النموذجية قبل الاعتماد والنشر في الامتحانات
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-600 focus:outline-none"
                  >
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingExam}
                    onClick={() => void handleImportExam()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{savingExam ? 'جاري النشر...' : 'اعتماد ونشر كامتحان'}</span>
                  </button>
                </div>
              </div>

              {savedExamNotice && (
                <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800">
                  تم نشر الاختبار بنجاح في قسم &quot;الامتحانات والدرجات&quot;.
                </div>
              )}

              <div className="divide-y divide-slate-200">
                {generatedQuestions.map((q, idx) => (
                  <div key={q.id} className="py-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">
                        {idx + 1}. {q.prompt}
                      </p>
                      <span className="font-mono-nums text-[11px] font-semibold text-blue-800">
                        {QUESTION_TYPE_LABEL[q.type]} · {q.points} درجات
                      </span>
                    </div>
                    {q.options.length > 0 && (
                      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {q.options.map((opt, oIdx) => (
                          <li
                            key={oIdx}
                            className={`rounded border px-3 py-1.5 ${
                              oIdx === q.correctIndex
                                ? 'border-teal-300 bg-teal-50 font-semibold text-teal-900'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            {opt}
                          </li>
                        ))}
                      </ul>
                    )}
                    {q.modelAnswer && (
                      <p className="rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-700">
                        <strong className="text-slate-900">الإجابة النموذجية للمعلم:</strong> {q.modelAnswer}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Executive Report Summarizer */}
      {activeTab === 'summary' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">ملخص التقارير والإحصائيات التنفيذية</h3>
              <p className="text-xs text-slate-500">
                توليد ملخص فوري لأداء المدارس، الحضور، التحصيل المالي، والتوصيات القيادية
              </p>
            </div>
            <button
              type="button"
              disabled={summarizing}
              onClick={() => void handleSummarize()}
              className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              <span>{summarizing ? 'جاري التلخيص...' : 'توليد الملخص التنفيذي'}</span>
            </button>
          </div>

          {summaryText ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-xs leading-loose text-slate-800 whitespace-pre-wrap">
              {summaryText}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              اضغط على &quot;توليد الملخص التنفيذي&quot; لإعداد قراءة تحليلية شاملة للإدارة العليا.
            </p>
          )}
        </div>
      )}

      {/* Add Approved Curriculum Lesson Modal */}
      <Modal
        open={lessonModalOpen}
        title="اعتماد محتوى درس جديد للمدرس الخصوصي"
        onClose={() => setLessonModalOpen(false)}
      >
        <form onSubmit={handleSaveApprovedLesson} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">عنوان الدرس المعتمد</label>
            <input
              type="text"
              required
              value={newLessonTitle}
              onChange={(e) => setNewLessonTitle(e.target.value)}
              placeholder="مثال: قوانين نيوتن للحركة"
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المقرر الدراسي</label>
              <select
                value={newLessonCourseId}
                onChange={(e) => setNewLessonCourseId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              >
                {data.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">المعلم / القسم المعتمد</label>
              <input
                type="text"
                required
                value={newLessonApprovedBy}
                onChange={(e) => setNewLessonApprovedBy(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              نص الدرس المعتمد (يلتزم الذكاء الاصطناعي بهذا النص حصراً)
            </label>
            <textarea
              rows={5}
              required
              value={newLessonContent}
              onChange={(e) => setNewLessonContent(e.target.value)}
              placeholder="أدخل التعريفات والقواعد والأمثلة المعتمدة في المنهج..."
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setLessonModalOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={savingLesson}
              className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
            >
              {savingLesson ? 'جاري الحفظ...' : 'اعتماد الدرس'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

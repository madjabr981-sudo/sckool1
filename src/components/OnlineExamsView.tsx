import {
  AlertTriangle,
  Bookmark,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Eye,
  FileText,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  PenTool,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ANSWER_MODE_LABEL,
  api,
  EXAM_TYPE_LABEL,
  PROCTOR_STATUS_LABEL,
  QUESTION_TYPE_LABEL,
} from '../lib/api.ts';
import type {
  BlankAnswerPage,
  ExamAnswerMode,
  ExamCategoryType,
  ExamGrade,
  ExamQuestion,
  ExamSubmission,
  OnlineExam,
  ProctorSessionStatus,
  QuestionType,
  SchoolDatabase,
} from '../types.ts';
import {Modal} from './Modal.tsx';

interface OnlineExamsViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateOnlineExam: (payload: Omit<OnlineExam, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteOnlineExam: (id: string) => Promise<void>;
  onUpsertExamSession: (
    examId: string,
    payload: {
      studentId: string;
      status?: ProctorSessionStatus;
      cameraActive?: boolean;
      consentGiven?: boolean;
      verificationNote?: string;
      eventText?: string;
      incrementWarning?: boolean;
    },
  ) => Promise<void>;
  onSubmitExamAttempt: (
    examId: string,
    payload: {
      studentId: string;
      answers: Record<string, string | number>;
      blankSheetPages?: BlankAnswerPage[];
    },
  ) => Promise<{submission: ExamSubmission; gradeEntry: ExamGrade | null}>;
  onReviewSubmissionGrade: (
    submissionId: string,
    payload: {finalScore: number; remarks: string; reviewerName?: string},
  ) => Promise<void>;
  onUnlockExamSubmission: (
    submissionId: string,
    payload: {reason: string; actorName?: string},
  ) => Promise<void>;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];

function createEmptyBlankPage(pageNumber: number, questionRef = 'عام'): BlankAnswerPage {
  return {
    pageNumber,
    questionRef,
    textAnswer: '',
    drawingDataUrl: '',
    uploadedFileName: '',
    uploadedPreviewUrl: '',
  };
}

export function OnlineExamsView({
  data,
  selectedBranchId,
  onCreateOnlineExam,
  onDeleteOnlineExam,
  onUpsertExamSession,
  onSubmitExamAttempt,
  onReviewSubmissionGrade,
  onUnlockExamSubmission,
}: OnlineExamsViewProps) {
  const [subTab, setSubTab] = useState<'scheduled' | 'builder' | 'room' | 'proctor'>('scheduled');

  // Visible exams scoped by selectedBranchId
  const visibleExams = useMemo(
    () =>
      data.onlineExams.filter(
        (e) => selectedBranchId === 'all' || e.branchId === selectedBranchId,
      ),
    [data.onlineExams, selectedBranchId],
  );

  const courseById = useMemo(
    () => new Map(data.courses.map((c) => [c.id, c])),
    [data.courses],
  );
  const studentById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students],
  );
  const teacherById = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t])),
    [data.teachers],
  );

  // ---------------- TAB 2: PRO EXAM & QUESTION BUILDER ----------------
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(data.courses[0]?.id ?? '');
  const [teacherId, setTeacherId] = useState(data.teachers[0]?.id ?? '');
  const [examType, setExamType] = useState<ExamCategoryType>('online');
  const [grade, setGrade] = useState('الصف العاشر');
  const [section, setSection] = useState('شعبة أ');
  const [examDate, setExamDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [periodNumber, setPeriodNumber] = useState('2');
  const [windowStart, setWindowStart] = useState('09:00');
  const [windowEnd, setWindowEnd] = useState('11:00');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [passingScore, setPassingScore] = useState('12');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [latePolicyMinutes, setLatePolicyMinutes] = useState('10');
  const [allowReentry, setAllowReentry] = useState(true);
  const [answerMode, setAnswerMode] = useState<ExamAnswerMode>('blank_sheet_hybrid');
  const [proctoringEnabled, setProctoringEnabled] = useState(true);
  const [randomize, setRandomize] = useState(true);
  const [allowedStudentIds, setAllowedStudentIds] = useState<string[]>([]);
  const [reviewApproved, setReviewApproved] = useState(false);
  const [builderError, setBuilderError] = useState('');
  const [builderSuccess, setBuilderSuccess] = useState('');
  const [savingExam, setSavingExam] = useState(false);

  // Manual Question Drafts
  const [qType, setQType] = useState<QuestionType>('mcq');
  const [qPrompt, setQPrompt] = useState('');
  const [qPoints, setQPoints] = useState('5');
  const [qDifficulty, setQDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [qMedia, setQMedia] = useState('');
  const [qModelAnswer, setQModelAnswer] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [opt4, setOpt4] = useState('');
  const [correctIndex, setCorrectIndex] = useState('0');
  const [draftQuestions, setDraftQuestions] = useState<ExamQuestion[]>([]);

  // Inline AI Question Generator
  const [aiTopic, setAiTopic] = useState('مراجعة شاملة للمنهج');
  const [aiCount, setAiCount] = useState('3');
  const [aiDiff, setAiDiff] = useState<'easy' | 'medium' | 'hard' | 'mixed'>('mixed');
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiTypes, setAiTypes] = useState<QuestionType[]>(['mcq', 'true_false', 'essay']);
  const [aiGenerating, setAiGenerating] = useState(false);

  // ---------------- TAB 3: EXAM ROOM + BLANK SHEET ----------------
  const [runningExam, setRunningExam] = useState<OnlineExam | null>(
    () => visibleExams[0] ?? null,
  );
  const [runnerStudentId, setRunnerStudentId] = useState(data.students[0]?.id ?? '');
  const [consentModalOpen, setConsentModalOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(true);
  const [roomEntered, setRoomEntered] = useState(false);
  const [orderedQuestions, setOrderedQuestions] = useState<ExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [focusWarnings, setFocusWarnings] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showBlankSheet, setShowBlankSheet] = useState(false);
  const [blankPages, setBlankPages] = useState<BlankAnswerPage[]>([createEmptyBlankPage(1)]);
  const [activeBlankPageIdx, setActiveBlankPageIdx] = useState(0);
  const [penColor, setPenColor] = useState('#0f172a');
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submittingAttempt, setSubmittingAttempt] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    submission: ExamSubmission;
    gradeEntry: ExamGrade | null;
  } | null>(null);

  // Camera & Drawing Canvas Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  // ---------------- TAB 4: PROCTOR CONSOLE & SUBMISSIONS ----------------
  const [proctorExamId, setProctorExamId] = useState<string>(() => visibleExams[0]?.id ?? '');
  const [expandedTimelineId, setExpandedTimelineId] = useState<string | null>(null);
  const [inspectingSubmission, setInspectingSubmission] = useState<ExamSubmission | null>(null);
  const [gradeFinalScore, setGradeFinalScore] = useState('');
  const [gradeRemarks, setGradeRemarks] = useState('');
  const [gradingBusy, setGradingBusy] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [proctorActionNotice, setProctorActionNotice] = useState('');

  useEffect(() => {
    if (!proctorExamId && visibleExams.length > 0) {
      setProctorExamId(visibleExams[0].id);
    }
  }, [proctorExamId, visibleExams]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  async function toggleCamera(notifySession = false) {
    if (cameraActive) {
      stopCamera();
      if (notifySession && runningExam && runnerStudentId && roomEntered) {
        void onUpsertExamSession(runningExam.id, {
          studentId: runnerStudentId,
          cameraActive: false,
          eventText: 'تم إيقاف الكاميرا من الطالب',
        });
      }
      return;
    }
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('المتصفح لا يدعم تشغيل الكاميرا — يمكنك المتابعة بالخيار المتاح بدون كاميرا.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video: true, audio: false});
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      if (notifySession && runningExam && runnerStudentId && roomEntered) {
        void onUpsertExamSession(runningExam.id, {
          studentId: runnerStudentId,
          cameraActive: true,
          eventText: 'تفعيل كاميرا المراقبة بنجاح',
        });
      }
    } catch {
      setCameraError('تعذر الوصول إلى الكاميرا — يمكنك المتابعة بالخيار المتاح بدون كاميرا.');
      setCameraActive(false);
    }
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Blocked inside sandboxed iframe
    }
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive, roomEntered, subTab]);

  // Restore canvas drawing whenever active blank sheet page changes
  useEffect(() => {
    if (!showBlankSheet || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const savedUrl = blankPages[activeBlankPageIdx]?.drawingDataUrl;
    if (savedUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = savedUrl;
    }
  }, [activeBlankPageIdx, showBlankSheet, blankPages.length]);

  // Persist answers & blank pages to localStorage while answering
  useEffect(() => {
    if (!runningExam || !roomEntered || submittedReceipt) return;
    try {
      localStorage.setItem(
        `smart-school-exam-${runningExam.id}-${runnerStudentId}`,
        JSON.stringify({answers, blankPages}),
      );
    } catch {
      // ignore quota error
    }
  }, [answers, blankPages, runningExam, runnerStudentId, roomEntered, submittedReceipt]);

  // Countdown timer
  useEffect(() => {
    if (!runningExam || !roomEntered || submittedReceipt) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [runningExam, roomEntered, submittedReceipt]);

  // Integrity tab-switch monitor
  useEffect(() => {
    if (!runningExam || !roomEntered || submittedReceipt) return;
    const handleVisibility = () => {
      if (document.hidden) {
        setFocusWarnings((prev) => prev + 1);
        void onUpsertExamSession(runningExam.id, {
          studentId: runnerStudentId,
          incrementWarning: true,
          eventText: 'رصد مغادرة نافذة الامتحان',
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [runningExam, roomEntered, submittedReceipt, runnerStudentId, onUpsertExamSession]);

  function loadSavedAttempt(examId: string, studentId: string): {
    answers: Record<string, string | number>;
    blankPages: BlankAnswerPage[];
  } {
    try {
      const raw = localStorage.getItem(`smart-school-exam-${examId}-${studentId}`);
      if (!raw) return {answers: {}, blankPages: [createEmptyBlankPage(1)]};
      const parsed = JSON.parse(raw) as {
        answers?: Record<string, string | number>;
        blankPages?: BlankAnswerPage[];
      };
      return {
        answers: parsed.answers ?? {},
        blankPages:
          parsed.blankPages && parsed.blankPages.length > 0
            ? parsed.blankPages
            : [createEmptyBlankPage(1)],
      };
    } catch {
      return {answers: {}, blankPages: [createEmptyBlankPage(1)]};
    }
  }

  function launchExamGate(exam: OnlineExam) {
    const qs = exam.randomize
      ? [...exam.questions].sort(() => Math.random() - 0.5)
      : exam.questions;
    const defaultStudent =
      (exam.allowedStudentIds && exam.allowedStudentIds.length > 0
        ? data.students.find((s) => exam.allowedStudentIds?.includes(s.id))?.id
        : undefined) ??
      data.students.find((s) => s.branchId === exam.branchId)?.id ??
      data.students[0]?.id ??
      '';
    setRunningExam(exam);
    setRunnerStudentId(defaultStudent);
    setOrderedQuestions(qs);
    setCurrentIdx(0);
    const saved = loadSavedAttempt(exam.id, defaultStudent);
    setAnswers(saved.answers);
    setBlankPages(saved.blankPages);
    setActiveBlankPageIdx(0);
    setMarkedForReview({});
    setFocusWarnings(0);
    setCameraError('');
    setRoomError('');
    setSubmittedReceipt(null);
    setRoomEntered(false);
    setShowBlankSheet(
      exam.answerMode === 'blank_sheet_hybrid' || exam.answerMode === 'paper_photo_upload',
    );
    setSecondsLeft(exam.durationMinutes * 60);
    setSubTab('room');
    setConsentModalOpen(true);
  }

  async function enterExamRoom(useCamera: boolean) {
    if (!runningExam || !runnerStudentId) return;
    setRoomError('');
    if (useCamera) {
      await toggleCamera(false);
    } else {
      stopCamera();
    }
    try {
      await onUpsertExamSession(runningExam.id, {
        studentId: runnerStudentId,
        status: 'answering',
        cameraActive: useCamera,
        consentGiven: consentChecked,
        verificationNote: useCamera
          ? 'تم التحقق بالموافقة والكاميرا'
          : 'دخول موثق بالخيار المتاح بدون كاميرا',
        eventText: useCamera
          ? 'دخول القاعة الامتحانية مع موافقة الكاميرا'
          : 'دخول القاعة الامتحانية بدون كاميرا (خيار متاح)',
      });
      setConsentModalOpen(false);
      setRoomEntered(true);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'تعذر تسجيل دخول القاعة.');
    }
  }

  async function requestProctorHelp() {
    if (!runningExam || !runnerStudentId) return;
    await onUpsertExamSession(runningExam.id, {
      studentId: runnerStudentId,
      status: 'help_requested',
      eventText: 'طلب الطالب مساعدة فورية من المراقب',
    });
  }

  async function confirmFinalSubmit() {
    if (!runningExam || !runnerStudentId) return;
    setSubmittingAttempt(true);
    setRoomError('');
    try {
      const hasAnyBlankContent = blankPages.some(
        (p) => p.textAnswer.trim() || p.drawingDataUrl || p.uploadedFileName,
      );
      const pagesToSend = showBlankSheet || hasAnyBlankContent ? blankPages : [];
      const res = await onSubmitExamAttempt(runningExam.id, {
        studentId: runnerStudentId,
        answers,
        blankSheetPages: pagesToSend,
      });
      setSubmittedReceipt(res);
      setConfirmSubmitOpen(false);
      stopCamera();
      localStorage.removeItem(`smart-school-exam-${runningExam.id}-${runnerStudentId}`);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'تعذر تسليم الامتحان.');
    } finally {
      setSubmittingAttempt(false);
    }
  }

  // Canvas drawing helpers
  function getCanvasPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return {x: 0, y: 0};
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const {x, y} = getCanvasPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const {x, y} = getCanvasPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    setBlankPages((prev) =>
      prev.map((p, idx) => (idx === activeBlankPageIdx ? {...p, drawingDataUrl: dataUrl} : p)),
    );
  }

  function clearActiveCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setBlankPages((prev) =>
      prev.map((p, idx) => (idx === activeBlankPageIdx ? {...p, drawingDataUrl: ''} : p)),
    );
  }

  function handlePaperUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setBlankPages((prev) =>
        prev.map((p, idx) =>
          idx === activeBlankPageIdx
            ? {...p, uploadedFileName: file.name, uploadedPreviewUrl: result}
            : p,
        ),
      );
    };
    reader.readAsDataURL(file);
  }

  // Builder helpers
  function addManualQuestion() {
    if (!qPrompt.trim()) return;
    const isMcq = qType === 'mcq' || qType === 'true_false';
    let options: string[] = [];
    if (qType === 'true_false') {
      options = [opt1.trim() || 'صح', opt2.trim() || 'خطأ'];
    } else if (qType === 'mcq') {
      options = [opt1, opt2, opt3, opt4].map((o) => o.trim()).filter(Boolean);
      if (options.length < 2) return;
    }
    setDraftQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now().toString(36)}-${prev.length}`,
        type: qType,
        prompt: qPrompt.trim(),
        options,
        correctIndex: isMcq ? Math.min(options.length - 1, Math.max(0, Number(correctIndex) || 0)) : 0,
        points: Math.max(1, Number(qPoints) || 5),
        difficulty: qDifficulty,
        passageOrMedia: qMedia.trim() || undefined,
        modelAnswer: qModelAnswer.trim() || undefined,
        approvedByTeacher: true,
      },
    ]);
    setQPrompt('');
    setQMedia('');
    setQModelAnswer('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
  }

  async function handleGenerateAiQuestions() {
    if (!aiTopic.trim()) return;
    setAiGenerating(true);
    setBuilderError('');
    try {
      const res = await api.aiGenerateQuestions({
        topic: aiTopic.trim(),
        grade,
        count: Math.min(10, Math.max(1, Number(aiCount) || 3)),
        difficulty: aiDiff,
        sourceText: aiSourceText.trim() || undefined,
        questionTypes: aiTypes.length > 0 ? aiTypes : ['mcq'],
      });
      setDraftQuestions((prev) => [...prev, ...res.questions]);
      setReviewApproved(false);
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'تعذر توليد الأسئلة بالذكاء الاصطناعي.');
    } finally {
      setAiGenerating(false);
    }
  }

  async function handlePublishExam(e: React.FormEvent) {
    e.preventDefault();
    setBuilderError('');
    setBuilderSuccess('');
    if (draftQuestions.length === 0) {
      setBuilderError('يرجى إضافة سؤال واحد على الأقل قبل النشر.');
      return;
    }
    const hasUnapproved = draftQuestions.some((q) => q.approvedByTeacher === false);
    if (!reviewApproved || hasUnapproved) {
      setBuilderError('يجب مراجعة جميع الأسئلة المولّدة واعتمادها من المعلم قبل نشر الامتحان.');
      return;
    }
    const course = courseById.get(courseId);
    const totalPoints = draftQuestions.reduce((s, q) => s + q.points, 0);
    setSavingExam(true);
    try {
      await onCreateOnlineExam({
        title: title.trim(),
        courseId,
        branchId: course?.branchId ?? data.branches[0]?.id ?? 'br-1',
        examType,
        grade: grade.trim(),
        section: section.trim(),
        teacherId: teacherId || undefined,
        examDate,
        periodNumber: Number(periodNumber) || 1,
        windowStart,
        windowEnd,
        durationMinutes: Number(durationMinutes) || 30,
        totalScore: totalPoints,
        passingScore: Number(passingScore) || Math.round(totalPoints * 0.6),
        maxAttempts: Number(maxAttempts) || 1,
        allowReentry,
        latePolicyMinutes: Number(latePolicyMinutes) || 10,
        allowedStudentIds: allowedStudentIds.length > 0 ? allowedStudentIds : undefined,
        answerMode,
        proctoringEnabled,
        reviewApproved: true,
        randomize,
        questions: draftQuestions,
      });
      setBuilderSuccess('تمت جدولة الامتحان والتحقق من عدم التعارض ونشره مع قائمة القاعة.');
      setTitle('');
      setDraftQuestions([]);
      setAllowedStudentIds([]);
      setReviewApproved(false);
      setSubTab('scheduled');
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'تعذر نشر الامتحان.');
    } finally {
      setSavingExam(false);
    }
  }

  // Room computed metrics
  const activeQuestion = orderedQuestions[currentIdx] ?? null;
  const activeStudent = studentById.get(runnerStudentId) ?? null;
  const answeredCount = orderedQuestions.filter((q) => {
    const val = answers[q.id];
    return val !== undefined && String(val).trim() !== '';
  }).length;
  const markedCount = orderedQuestions.filter((q) => Boolean(markedForReview[q.id])).length;
  const unansweredCount = Math.max(0, orderedQuestions.length - answeredCount);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const activeBlankPage = blankPages[activeBlankPageIdx] ?? blankPages[0];

  // Proctor Console metrics
  const proctorSessions = useMemo(
    () => (data.examSessions ?? []).filter((s) => s.examId === proctorExamId),
    [data.examSessions, proctorExamId],
  );
  const proctorSubmissions = useMemo(
    () => (data.examSubmissions ?? []).filter((s) => s.examId === proctorExamId),
    [data.examSubmissions, proctorExamId],
  );
  const proctorCounts = useMemo(() => {
    const inside = proctorSessions.filter((s) =>
      ['in_room', 'answering', 're_allowed'].includes(s.status),
    ).length;
    const notEntered = proctorSessions.filter((s) => s.status === 'not_entered').length;
    const submitted = proctorSessions.filter((s) => s.status === 'submitted').length;
    const alerts = proctorSessions.filter(
      (s) =>
        ['help_requested', 'disconnected', 'exited'].includes(s.status) || s.proctorWarnings > 0,
    ).length;
    return {inside, notEntered, submitted, alerts};
  }, [proctorSessions]);

  const branchStudents = useMemo(() => {
    const course = courseById.get(courseId);
    const targetBranch =
      selectedBranchId !== 'all' ? selectedBranchId : course?.branchId ?? data.branches[0]?.id;
    return data.students.filter((s) => !targetBranch || s.branchId === targetBranch);
  }, [data.students, data.branches, courseById, courseId, selectedBranchId]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation for the Pro Exam Engine */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['scheduled', `الامتحانات المجدولة (${visibleExams.length})`],
              ['builder', 'منشئ الامتحان والأسئلة الذكي'],
              ['room', 'القاعة الامتحانية وورقة الإجابة'],
              ['proctor', 'لوحة المراقب والتسليمات'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`rounded px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-semibold text-slate-500">
          {proctorCounts.alerts > 0
            ? `تنبيهات المراقبة النشطة: ${proctorCounts.alerts}`
            : 'بيئة الامتحانات والاعتماد الموثق نشطة'}
        </span>
      </div>

      {/* TAB 1: SCHEDULED EXAMS */}
      {subTab === 'scheduled' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleExams.map((exam) => {
            const typeLabel = EXAM_TYPE_LABEL[exam.examType ?? 'online'];
            const modeLabel = ANSWER_MODE_LABEL[exam.answerMode ?? 'system_direct'];
            const teacherName = exam.teacherId ? teacherById.get(exam.teacherId)?.fullName : null;
            return (
              <div
                key={exam.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                          {typeLabel}
                        </span>
                        {exam.proctoringEnabled && (
                          <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                            مراقبة ذكية
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{exam.title}</h4>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {courseById.get(exam.courseId)?.title ?? 'مقرر'} · {exam.grade ?? 'عام'}{' '}
                        {exam.section ? `(${exam.section})` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteOnlineExam(exam.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                      title="حذف الامتحان"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-md border border-slate-100 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                    <div>
                      <span className="text-slate-500">التاريخ والحصة: </span>
                      <strong className="font-mono-nums">
                        {exam.examDate ?? exam.createdAt} (حصة {exam.periodNumber ?? 'مرنة'})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">نافذة الدخول: </span>
                      <strong className="font-mono-nums">
                        {exam.windowStart ?? '09:00'} – {exam.windowEnd ?? '11:00'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">المدة والدرجة: </span>
                      <strong className="font-mono-nums">
                        {exam.durationMinutes} د · نجاح {exam.passingScore ?? 60}/{exam.totalScore ?? 100}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">المحاولات: </span>
                      <strong className="font-mono-nums">
                        {exam.maxAttempts ?? 1} · {exam.questions.length} أسئلة
                      </strong>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600">
                    نمط الإجابة: <span className="font-semibold text-slate-800">{modeLabel}</span>
                    {teacherName ? ` · المعلم: ${teacherName}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => launchExamGate(exam)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>دخول القاعة الامتحانية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProctorExamId(exam.id);
                      setSubTab('proctor');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Users className="h-3.5 w-3.5 text-teal-700" />
                    <span>المراقبة والتصحيح</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: PRO EXAM BUILDER + AI QUESTION GENERATOR */}
      {subTab === 'builder' && (
        <form onSubmit={handlePublishExam} className="space-y-5">
          {builderError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              {builderError}
            </div>
          )}
          {builderSuccess && (
            <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-800">
              {builderSuccess}
            </div>
          )}

          {/* Exam Schedule & Governance Settings */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              1. إعدادات الجدول الامتحاني ومنع التعارض (10 أنواع امتحانات و3 أنماط إجابة)
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-700">عنوان الامتحان</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: الامتحان الشهري في الفيزياء — الفصل الثاني"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">نوع الامتحان (10 أنواع)</label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as ExamCategoryType)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {(Object.keys(EXAM_TYPE_LABEL) as ExamCategoryType[]).map((k) => (
                    <option key={k} value={k}>
                      {EXAM_TYPE_LABEL[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">المقرر</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">المعلم المسؤول</label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {data.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">الصف</label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">الشعبة</label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">تاريخ الامتحان</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">رقم الحصة (1–6)</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={periodNumber}
                  onChange={(e) => setPeriodNumber(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">بدء النافذة</label>
                <input
                  type="time"
                  value={windowStart}
                  onChange={(e) => setWindowStart(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">نهاية النافذة</label>
                <input
                  type="time"
                  value={windowEnd}
                  onChange={(e) => setWindowEnd(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">المدة (دقيقة)</label>
                <input
                  type="number"
                  min={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">نمط الإجابة</label>
                <select
                  value={answerMode}
                  onChange={(e) => setAnswerMode(e.target.value as ExamAnswerMode)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                >
                  {(Object.keys(ANSWER_MODE_LABEL) as ExamAnswerMode[]).map((m) => (
                    <option key={m} value={m}>
                      {ANSWER_MODE_LABEL[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">درجة النجاح</label>
                <input
                  type="number"
                  min={1}
                  value={passingScore}
                  onChange={(e) => setPassingScore(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">الحد الأقصى للمحاولات</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">سماح التأخير (دقائق)</label>
                <input
                  type="number"
                  min={0}
                  value={latePolicyMinutes}
                  onChange={(e) => setLatePolicyMinutes(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={proctoringEnabled}
                  onChange={(e) => setProctoringEnabled(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>تفعيل المراقبة الذكية وإلزام موافقة الكاميرا / الخيار المتاح</span>
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={allowReentry}
                  onChange={(e) => setAllowReentry(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>السماح بإعادة الدخول عند انقطاع الإنترنت بإذن المراقب</span>
              </label>
              <label className="flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={randomize}
                  onChange={(e) => setRandomize(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>ترتيب عشوائي للأسئلة</span>
              </label>
            </div>

            {/* Allowed Students Picker */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 font-semibold text-slate-800">
                الطلاب المخولون بدخول الامتحان (اتركه فارغاً ليشمل كل طلاب الصف/المدرسة):
              </p>
              <div className="flex flex-wrap gap-2">
                {branchStudents.map((st) => {
                  const checked = allowedStudentIds.includes(st.id);
                  return (
                    <label
                      key={st.id}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-semibold ${
                        checked
                          ? 'border-blue-500 bg-blue-50 text-blue-900'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAllowedStudentIds((prev) =>
                            checked ? prev.filter((x) => x !== st.id) : [...prev, st.id],
                          )
                        }
                        className="accent-blue-700"
                      />
                      <span>{st.fullName}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {/* AI Question Generator & Manual Builder Side-by-Side */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Inline AI Generator */}
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  2أ. المولّد الذكي للأسئلة من الدروس وملفات PDF
                </h3>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                  placeholder="موضوع الدرس"
                  className="col-span-2 rounded border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={aiCount}
                  onChange={(e) => setAiCount(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1.5 font-mono-nums"
                  placeholder="العدد"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={aiDiff}
                  onChange={(e) =>
                    setAiDiff(e.target.value as 'easy' | 'medium' | 'hard' | 'mixed')
                  }
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="mixed">صعوبة متدرجة</option>
                  <option value="easy">سهل</option>
                  <option value="medium">متوسط</option>
                  <option value="hard">متقدم / صعب</option>
                </select>
                <div className="flex flex-wrap items-center gap-1">
                  {(['mcq', 'true_false', 'essay', 'math'] as QuestionType[]).map((qt) => {
                    const active = aiTypes.includes(qt);
                    return (
                      <button
                        key={qt}
                        type="button"
                        onClick={() =>
                          setAiTypes((prev) =>
                            active ? prev.filter((x) => x !== qt) : [...prev, qt],
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          active
                            ? 'border-blue-500 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-500'
                        }`}
                      >
                        {QUESTION_TYPE_LABEL[qt]}
                      </button>
                    );
                  })}
                </div>
              </div>
              <textarea
                rows={3}
                value={aiSourceText}
                onChange={(e) => setAiSourceText(e.target.value)}
                placeholder="الصق نص الدرس أو مقتطفات PDF ليتم استخراج الأسئلة وإجاباتها النموذجية منها..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5"
              />
              <button
                type="button"
                disabled={aiGenerating}
                onClick={() => void handleGenerateAiQuestions()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {aiGenerating ? 'جاري توليد الأسئلة بالذكاء الاصطناعي...' : 'توليد مسودة أسئلة للمراجعة'}
                </span>
              </button>
            </section>

            {/* Manual 10-Type Question Builder */}
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900">
                2ب. إضافة سؤال يدوي (يدعم 10 أنواع أسئلة)
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as QuestionType)}
                  className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((qt) => (
                    <option key={qt} value={qt}>
                      {QUESTION_TYPE_LABEL[qt]}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={qPoints}
                  onChange={(e) => setQPoints(e.target.value)}
                  placeholder="الدرجة"
                  className="rounded border border-slate-300 px-2.5 py-1.5 font-mono-nums"
                />
              </div>

              <input
                type="text"
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="نص السؤال أو المطلوب..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5"
              />

              {(qType === 'reading_passage' ||
                qType === 'image_diagram' ||
                qType === 'audio' ||
                qType === 'math') && (
                <input
                  type="text"
                  value={qMedia}
                  onChange={(e) => setQMedia(e.target.value)}
                  placeholder="نص القطعة أو وصف المخطط / المعادلة / الملف الصوتي المرفق..."
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5"
                />
              )}

              {(qType === 'mcq' || qType === 'true_false') && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={opt1}
                      onChange={(e) => setOpt1(e.target.value)}
                      placeholder={qType === 'true_false' ? 'صح' : 'الخيار 1'}
                      className="rounded border border-slate-300 px-2.5 py-1.5"
                    />
                    <input
                      type="text"
                      value={opt2}
                      onChange={(e) => setOpt2(e.target.value)}
                      placeholder={qType === 'true_false' ? 'خطأ' : 'الخيار 2'}
                      className="rounded border border-slate-300 px-2.5 py-1.5"
                    />
                    {qType === 'mcq' && (
                      <>
                        <input
                          type="text"
                          value={opt3}
                          onChange={(e) => setOpt3(e.target.value)}
                          placeholder="الخيار 3 (اختياري)"
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                        <input
                          type="text"
                          value={opt4}
                          onChange={(e) => setOpt4(e.target.value)}
                          placeholder="الخيار 4 (اختياري)"
                          className="rounded border border-slate-300 px-2.5 py-1.5"
                        />
                      </>
                    )}
                  </div>
                  <select
                    value={correctIndex}
                    onChange={(e) => setCorrectIndex(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="0">الإجابة الصحيحة: الخيار 1</option>
                    <option value="1">الإجابة الصحيحة: الخيار 2</option>
                    {qType === 'mcq' && (
                      <>
                        <option value="2">الإجابة الصحيحة: الخيار 3</option>
                        <option value="3">الإجابة الصحيحة: الخيار 4</option>
                      </>
                    )}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qDifficulty}
                  onChange={(e) => setQDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="easy">سهل</option>
                  <option value="medium">متوسط</option>
                  <option value="hard">صعب</option>
                </select>
                <input
                  type="text"
                  value={qModelAnswer}
                  onChange={(e) => setQModelAnswer(e.target.value)}
                  placeholder="الإجابة النموذجية للتصحيح (اختياري)"
                  className="rounded border border-slate-300 px-2.5 py-1.5"
                />
              </div>

              <button
                type="button"
                onClick={addManualQuestion}
                className="inline-flex w-full items-center justify-center gap-1 rounded-md bg-slate-800 px-4 py-2 font-semibold text-white hover:bg-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إدراج السؤال في مسودة الامتحان</span>
              </button>
            </section>
          </div>

          {/* Draft Questions Review & Teacher Approval Gate */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                3. مراجعة الأسئلة واعتماد المعلم ({draftQuestions.length} أسئلة · إجمالي{' '}
                <span className="font-mono-nums">
                  {draftQuestions.reduce((s, q) => s + q.points, 0)}
                </span>{' '}
                درجة)
              </h3>
              {draftQuestions.some((q) => q.approvedByTeacher === false) && (
                <button
                  type="button"
                  onClick={() =>
                    setDraftQuestions((prev) =>
                      prev.map((q) => ({...q, approvedByTeacher: true})),
                    )
                  }
                  className="rounded border border-teal-300 bg-teal-50 px-3 py-1 font-semibold text-teal-800 hover:bg-teal-100"
                >
                  اعتماد جميع الأسئلة المولدة
                </button>
              )}
            </div>

            {draftQuestions.length === 0 ? (
              <p className="rounded border border-dashed border-slate-300 py-6 text-center text-slate-500">
                لا توجد أسئلة في المسودة بعد — أضف أسئلة يدوياً أو استخدم المولّد الذكي أعلاه.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 rounded border border-slate-200">
                {draftQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-start justify-between gap-3 p-3.5"
                  >
                    <div className="space-y-1 flex-1 min-w-[240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums font-bold text-blue-800">س{idx + 1}</span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {QUESTION_TYPE_LABEL[q.type]}
                        </span>
                        <span className="font-mono-nums text-[11px] font-semibold text-slate-600">
                          {q.points} درجات
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            q.approvedByTeacher === false
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-teal-200 bg-teal-50 text-teal-800'
                          }`}
                        >
                          {q.approvedByTeacher === false ? 'بانتظار اعتماد المعلم' : 'معتمد'}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-900">{q.prompt}</p>
                      {q.modelAnswer && (
                        <p className="text-[11px] text-teal-800">الإجابة النموذجية: {q.modelAnswer}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {q.approvedByTeacher === false && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? {...item, approvedByTeacher: true} : item,
                              ),
                            )
                          }
                          className="rounded border border-teal-300 bg-teal-50 px-2.5 py-1 font-semibold text-teal-800"
                        >
                          اعتماد
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraftQuestions((prev) => prev.filter((item) => item.id !== q.id))
                        }
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <label className="flex items-center gap-2 font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={reviewApproved}
                  onChange={(e) => setReviewApproved(e.target.checked)}
                  className="accent-teal-700"
                />
                <span>تمت مراجعة جميع الأسئلة والدرجات واعتمادها قبل النشر (بوابة المعلم الإلزامية)</span>
              </label>

              <button
                type="submit"
                disabled={savingExam || draftQuestions.length === 0 || !reviewApproved}
                className="rounded-md bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {savingExam ? 'جاري النشر والفحص...' : 'نشر الامتحان وتجهيز القاعة'}
              </button>
            </div>
          </section>
        </form>
      )}

      {/* TAB 3: EXAM ROOM + BLANK DIGITAL ANSWER SHEET + VERIFIED RECEIPT */}
      {subTab === 'room' && (
        <section className="space-y-4">
          {!runningExam ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs">
              <p className="font-bold text-slate-900">اختر امتحاناً من قائمة الامتحانات المجدولة لبدء الدخول إلى القاعة</p>
              <button
                type="button"
                onClick={() => setSubTab('scheduled')}
                className="mt-3 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white"
              >
                العودة إلى الامتحانات المجدولة
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-blue-200 bg-white p-5 space-y-5">
              {/* Top Exam Room Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-teal-700" />
                    <h4 className="text-base font-bold text-slate-900">{runningExam.title}</h4>
                    <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {ANSWER_MODE_LABEL[runningExam.answerMode ?? 'system_direct']}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span>الطالب:</span>
                    <select
                      value={runnerStudentId}
                      disabled={roomEntered || Boolean(submittedReceipt)}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setRunnerStudentId(nextId);
                        const saved = loadSavedAttempt(runningExam.id, nextId);
                        setAnswers(saved.answers);
                        setBlankPages(saved.blankPages);
                      }}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-800"
                    >
                      {data.students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.fullName} ({s.studentCode})
                        </option>
                      ))}
                    </select>
                    {!roomEntered && !submittedReceipt && (
                      <button
                        type="button"
                        onClick={() => setConsentModalOpen(true)}
                        className="rounded bg-blue-700 px-3 py-1 font-semibold text-white hover:bg-blue-800"
                      >
                        تأكيد الهوية ودخول القاعة
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {roomEntered && !submittedReceipt && (
                    <>
                      <button
                        type="button"
                        onClick={() => void requestProctorHelp()}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>طلب مساعدة المراقب</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBlankSheet((prev) => !prev)}
                        className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                          showBlankSheet
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>{showBlankSheet ? 'إخفاء الورقة البيضاء' : 'ورقة الإجابة البيضاء'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleCamera(true)}
                        className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                          cameraActive
                            ? 'border-teal-300 bg-teal-50 text-teal-800'
                            : 'border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        {cameraActive ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
                        <span>{cameraActive ? 'الكاميرا نشطة' : 'تشغيل الكاميرا'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleFullscreen()}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                      </button>
                    </>
                  )}
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono-nums text-xs font-bold ${
                      secondsLeft <= 120
                        ? 'border-rose-300 bg-rose-50 text-rose-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {mm}:{ss}
                    </span>
                  </div>
                </div>
              </div>

              {roomError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
                  {roomError}
                </div>
              )}

              {cameraError && roomEntered && !submittedReceipt && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
                  {cameraError}
                </div>
              )}

              {/* Verified Submission Receipt */}
              {submittedReceipt ? (
                <div className="rounded-lg border border-teal-200 bg-teal-50 p-6 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-teal-700" />
                  <p className="text-base font-bold text-teal-900">
                    تم استلام وتسليم ورقة الامتحان وإغلاقها نهائياً
                  </p>
                  <p className="font-mono-nums text-sm font-bold text-slate-900">
                    رقم الإيصال الموثق: {submittedReceipt.submission.receiptNumber} · المحاولة رقم{' '}
                    {submittedReceipt.submission.attemptNumber}
                  </p>
                  <p className="font-mono-nums text-lg font-bold text-teal-800">
                    الدرجة الموضوعية: {submittedReceipt.submission.earnedObjectiveScore} /{' '}
                    {submittedReceipt.submission.maxScore}
                  </p>
                  <p className="text-xs text-teal-800">
                    {submittedReceipt.submission.manualGradingPending
                      ? 'بانتظار مراجعة واعتماد المعلم للأسئلة المفتوحة أو ورقة الإجابة البيضاء.'
                      : 'تم اعتماد الدرجة وترحيلها تلقائياً إلى سجل الدرجات الرسمي.'}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProctorExamId(runningExam.id);
                        setSubTab('proctor');
                      }}
                      className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      عرض حالة التسليم في لوحة المراقب
                    </button>
                  </div>
                </div>
              ) : !roomEntered ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center space-y-3 text-xs">
                  <Lock className="mx-auto h-7 w-7 text-blue-700" />
                  <p className="text-sm font-bold text-slate-900">
                    بوابة التحقق من الهوية والموافقة قبل بدء الامتحان
                  </p>
                  <p className="mx-auto max-w-xl text-slate-600">
                    اضغط على &quot;تأكيد الهوية ودخول القاعة&quot; للموافقة على تعليمات الامتحان واختيار المراقبة بالكاميرا أو المتابعة بالخيار المتاح.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConsentModalOpen(true)}
                    className="rounded-md bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800"
                  >
                    بدء التحقق والدخول إلى القاعة
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Integrity Strip */}
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-2 text-xs ${
                      focusWarnings > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-teal-200 bg-teal-50/70 text-teal-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      {focusWarnings > 0 ? (
                        <AlertTriangle className="h-4 w-4 text-amber-700" />
                      ) : (
                        <ShieldCheck className="h-4 w-4 text-teal-700" />
                      )}
                      <span>
                        {focusWarnings > 0
                          ? `رُصد ${focusWarnings} تنبيه مغادرة شاشة وتم تسجيله في سجل المراقب`
                          : 'الجلسة مراقبة ومفعّلة — الحفظ التلقائي للإجابات والورقة البيضاء يعمل'}
                      </span>
                    </div>
                    <span className="font-mono-nums text-[11px] font-bold">
                      {activeStudent?.fullName} ({activeStudent?.studentCode})
                    </span>
                  </div>

                  {/* Interactive Questions + Navigator */}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-8">
                      {activeQuestion && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-nums font-bold text-blue-800">
                                سؤال {currentIdx + 1} من {orderedQuestions.length}
                              </span>
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {QUESTION_TYPE_LABEL[activeQuestion.type]}
                              </span>
                            </div>
                            <span className="font-mono-nums font-semibold text-slate-600">
                              {activeQuestion.points} درجات
                            </span>
                          </div>

                          {activeQuestion.passageOrMedia && (
                            <div className="rounded border border-blue-200 bg-blue-50/60 p-3 text-xs text-slate-800">
                              <p className="mb-1 font-bold text-blue-900">مرفق / نص قراءة:</p>
                              <p className="leading-relaxed">{activeQuestion.passageOrMedia}</p>
                            </div>
                          )}

                          <p className="text-sm font-bold leading-relaxed text-slate-900">
                            {activeQuestion.prompt}
                          </p>

                          {activeQuestion.type === 'mcq' || activeQuestion.type === 'true_false' ? (
                            <div className="space-y-2">
                              {activeQuestion.options.map((opt, oIdx) => {
                                const selected = answers[activeQuestion.id] === oIdx;
                                return (
                                  <label
                                    key={oIdx}
                                    className={`flex cursor-pointer items-center gap-3 rounded-md border px-4 py-3 text-xs transition-colors ${
                                      selected
                                        ? 'border-blue-600 bg-blue-50 font-semibold text-blue-950'
                                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`q-${activeQuestion.id}`}
                                      checked={selected}
                                      onChange={() =>
                                        setAnswers((prev) => ({
                                          ...prev,
                                          [activeQuestion.id]: oIdx,
                                        }))
                                      }
                                      className="accent-blue-700"
                                    />
                                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-slate-50 font-bold text-slate-700">
                                      {OPTION_LETTERS[oIdx] ?? oIdx + 1}
                                    </span>
                                    <span className="flex-1">{opt}</span>
                                  </label>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <label className="block text-xs font-semibold text-slate-700">
                                إجابة الطالب ({QUESTION_TYPE_LABEL[activeQuestion.type]}):
                              </label>
                              <textarea
                                rows={4}
                                value={String(answers[activeQuestion.id] ?? '')}
                                onChange={(e) =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [activeQuestion.id]: e.target.value,
                                  }))
                                }
                                placeholder="اكتب إجابتك هنا أو استخدم ورقة الإجابة البيضاء بالأسفل للرسم والحل..."
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setMarkedForReview((prev) => ({
                                    ...prev,
                                    [activeQuestion.id]: !prev[activeQuestion.id],
                                  }))
                                }
                                className={`inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-semibold ${
                                  markedForReview[activeQuestion.id]
                                    ? 'border-amber-400 bg-amber-100 text-amber-900'
                                    : 'border-slate-300 bg-white text-slate-700'
                                }`}
                              >
                                <Bookmark className="h-3.5 w-3.5" />
                                <span>تأشير للمراجعة</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setAnswers((prev) => {
                                    const next = {...prev};
                                    delete next[activeQuestion.id];
                                    return next;
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>مسح</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={currentIdx === 0}
                                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                                <span>السابق</span>
                              </button>
                              {currentIdx < orderedQuestions.length - 1 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCurrentIdx((i) => Math.min(orderedQuestions.length - 1, i + 1))
                                  }
                                  className="inline-flex items-center gap-1 rounded bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white"
                                >
                                  <span>التالي</span>
                                  <ChevronLeft className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmSubmitOpen(true)}
                                  className="rounded bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                                >
                                  مراجعة وتسليم نهائي
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <aside className="space-y-4 lg:col-span-4">
                      {cameraActive && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <p className="mb-2 text-[11px] font-bold text-slate-800">
                            بث كاميرا التحقق المباشر
                          </p>
                          <div className="h-28 overflow-hidden rounded border border-slate-300 bg-slate-900">
                            <video
                              ref={videoRef}
                              autoPlay
                              muted
                              playsInline
                              className="h-full w-full object-cover"
                            />
                          </div>
                        </div>
                      )}

                      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">خريطة الأسئلة</span>
                          <span className="font-mono-nums text-[11px] text-slate-500">
                            {answeredCount}/{orderedQuestions.length} مجاب
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {orderedQuestions.map((q, idx) => {
                            const isCurrent = idx === currentIdx;
                            const isMarked = Boolean(markedForReview[q.id]);
                            const isAnswered =
                              answers[q.id] !== undefined && String(answers[q.id]).trim() !== '';
                            return (
                              <button
                                key={q.id}
                                type="button"
                                onClick={() => setCurrentIdx(idx)}
                                className={`h-8 rounded border font-mono-nums text-xs font-bold ${
                                  isCurrent
                                    ? 'border-blue-700 bg-blue-700 text-white'
                                    : isMarked
                                      ? 'border-amber-400 bg-amber-100 text-amber-900'
                                      : isAnswered
                                        ? 'border-teal-400 bg-teal-100 text-teal-900'
                                        : 'border-slate-300 bg-slate-50 text-slate-700'
                                }`}
                              >
                                {idx + 1}
                              </button>
                            );
                          })}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                          <div className="rounded bg-teal-50 py-1 text-teal-800">
                            <strong className="font-mono-nums block">{answeredCount}</strong>مجاب
                          </div>
                          <div className="rounded bg-amber-50 py-1 text-amber-800">
                            <strong className="font-mono-nums block">{markedCount}</strong>للمراجعة
                          </div>
                          <div className="rounded bg-slate-100 py-1 text-slate-700">
                            <strong className="font-mono-nums block">{unansweredCount}</strong>متبقي
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setConfirmSubmitOpen(true)}
                          className="w-full rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          معاينة وتسليم الامتحان نهائياً
                        </button>
                      </div>
                    </aside>
                  </div>

                  {/* Digital Blank Answer Sheet + Canvas Drawing + Paper Upload */}
                  {showBlankSheet && activeBlankPage && (
                    <section className="rounded-lg border border-slate-300 bg-slate-50 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-2">
                          <PenTool className="h-4 w-4 text-blue-700" />
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">
                              ورقة الإجابة البيضاء الرقمية (كتابة، رسم هندسي، ورفع حل ورقي)
                            </h4>
                            <p className="text-[11px] text-slate-500">
                              تُحفظ الصفحات تلقائياً وترسل مع تسليم الطالب ليراجعها ويعتمدها المعلم
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {blankPages.map((pg, idx) => (
                            <button
                              key={pg.pageNumber}
                              type="button"
                              onClick={() => setActiveBlankPageIdx(idx)}
                              className={`rounded border px-2.5 py-1 font-mono-nums text-xs font-bold ${
                                idx === activeBlankPageIdx
                                  ? 'border-blue-700 bg-blue-700 text-white'
                                  : 'border-slate-300 bg-white text-slate-700'
                              }`}
                            >
                              صفحة {pg.pageNumber}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const nextNum = blankPages.length + 1;
                              setBlankPages((prev) => [...prev, createEmptyBlankPage(nextNum)]);
                              setActiveBlankPageIdx(blankPages.length);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800"
                          >
                            <Plus className="h-3 w-3" />
                            <span>إضافة صفحة</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <div className="space-y-3 text-xs">
                          <div>
                            <label className="mb-1 block font-semibold text-slate-700">
                              ربط هذه الصفحة بالسؤال
                            </label>
                            <select
                              value={activeBlankPage.questionRef}
                              onChange={(e) =>
                                setBlankPages((prev) =>
                                  prev.map((p, idx) =>
                                    idx === activeBlankPageIdx
                                      ? {...p, questionRef: e.target.value}
                                      : p,
                                  ),
                                )
                              }
                              className="w-full rounded border border-slate-300 bg-white px-3 py-1.5"
                            >
                              <option value="عام">حل عام / مسودة شاملة</option>
                              {orderedQuestions.map((q, qIdx) => (
                                <option key={q.id} value={`س${qIdx + 1}: ${q.prompt.slice(0, 40)}`}>
                                  س{qIdx + 1}: {q.prompt.slice(0, 50)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block font-semibold text-slate-700">
                              الكتابة النصية والخطوات الرياضية
                            </label>
                            <textarea
                              rows={5}
                              value={activeBlankPage.textAnswer}
                              onChange={(e) =>
                                setBlankPages((prev) =>
                                  prev.map((p, idx) =>
                                    idx === activeBlankPageIdx
                                      ? {...p, textAnswer: e.target.value}
                                      : p,
                                  ),
                                )
                              }
                              placeholder="اكتب خطوات الحل أو الإجابة المقالية التفصيلية هنا..."
                              className="w-full rounded border border-slate-300 bg-white p-2.5 text-xs"
                            />
                          </div>

                          <div className="rounded border border-slate-200 bg-white p-3 space-y-2">
                            <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-slate-700">
                              <span className="inline-flex items-center gap-1.5">
                                <Upload className="h-3.5 w-3.5 text-blue-700" />
                                <span>رفع صورة حل ورقي بخط اليد أو ملف PDF</span>
                              </span>
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={handlePaperUpload}
                                className="text-[11px]"
                              />
                            </label>
                            {activeBlankPage.uploadedFileName && (
                              <div className="space-y-2 pt-1">
                                <p className="font-mono-nums text-[11px] font-semibold text-teal-700">
                                  تم إرفاق: {activeBlankPage.uploadedFileName}
                                </p>
                                {activeBlankPage.uploadedPreviewUrl?.startsWith('data:image/') && (
                                  <img
                                    src={activeBlankPage.uploadedPreviewUrl}
                                    alt="معاينة الورقة المرفوعة"
                                    className="max-h-36 rounded border border-slate-200 object-contain"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-700">
                              لوح الرسم والكتابة الحرة بالقلم / اللمس
                            </span>
                            <div className="flex items-center gap-1.5">
                              {['#0f172a', '#1d4ed8', '#be123c'].map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  onClick={() => setPenColor(color)}
                                  className={`h-5 w-5 rounded border ${
                                    penColor === color ? 'ring-2 ring-blue-400' : 'border-slate-300'
                                  }`}
                                  style={{backgroundColor: color}}
                                  aria-label="اختيار لون القلم"
                                />
                              ))}
                              <button
                                type="button"
                                onClick={clearActiveCanvas}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                              >
                                <Eraser className="h-3 w-3" />
                                <span>مسح اللوح</span>
                              </button>
                            </div>
                          </div>
                          <canvas
                            ref={canvasRef}
                            width={560}
                            height={240}
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerLeave={handlePointerUp}
                            className="w-full touch-none rounded border border-slate-300 bg-white cursor-crosshair"
                          />
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: LIVE PROCTOR ROOM & SUBMISSIONS GRADING */}
      {subTab === 'proctor' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-800">الامتحان المراقَب:</label>
              <select
                value={proctorExamId}
                onChange={(e) => setProctorExamId(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
              >
                {visibleExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.examDate ?? ex.createdAt})
                  </option>
                ))}
              </select>
            </div>
            {proctorActionNotice && (
              <span className="text-xs font-semibold text-teal-700">{proctorActionNotice}</span>
            )}
          </div>

          {/* Section 11 Live Room Counters */}
          <section className="grid grid-cols-2 divide-x rtl:divide-x-reverse divide-slate-200 rounded-lg border border-slate-200 bg-white lg:grid-cols-4">
            <div className="p-4">
              <p className="text-xs font-semibold text-slate-500">داخل القاعة</p>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-blue-700">
                {proctorCounts.inside}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-slate-500">لم يدخلوا</p>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-slate-700">
                {proctorCounts.notEntered}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-slate-500">سلّموا</p>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-teal-700">
                {proctorCounts.submitted}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-semibold text-slate-500">تنبيهات وطلبات مساعدة</p>
              <p className="mt-1 font-mono-nums text-2xl font-bold text-rose-700">
                {proctorCounts.alerts}
              </p>
            </div>
          </section>

          {/* Student Room Roster Table (8 statuses + re-allow + timeline) */}
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                مراقبة حالة الطلاب اللحظية داخل القاعة الامتحانية (8 حالات وسجل زمني)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-4 py-3">الطالب</th>
                    <th className="px-4 py-3">الحالة المباشرة</th>
                    <th className="px-4 py-3">النشاط والمحاولة</th>
                    <th className="px-4 py-3">الكاميرا والتنبيهات</th>
                    <th className="px-4 py-3 text-end">أدوات المراقب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {proctorSessions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        لا توجد جلسات طلاب مسجلة لهذا الامتحان بعد.
                      </td>
                    </tr>
                  ) : (
                    proctorSessions.map((ses) => {
                      const st = studentById.get(ses.studentId);
                      const statusMeta = PROCTOR_STATUS_LABEL[ses.status];
                      const expanded = expandedTimelineId === ses.id;
                      return (
                        <tr key={ses.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{st?.fullName ?? ses.studentId}</p>
                            <p className="font-mono-nums text-[11px] text-slate-500">
                              {st?.studentCode ?? ''}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold ${statusMeta.tone}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono-nums text-[11px] text-slate-600">
                            محاولة {ses.attemptNumber} · بدء {ses.startedAt} · آخر نشاط{' '}
                            {ses.lastActiveAt}
                          </td>
                          <td className="px-4 py-3 text-[11px]">
                            <span
                              className={
                                ses.cameraActive
                                  ? 'font-semibold text-teal-700'
                                  : 'text-slate-500'
                              }
                            >
                              {ses.cameraActive ? 'كاميرا مفعلة' : 'بدون كاميرا'}
                            </span>
                            {' · '}
                            <span
                              className={`font-mono-nums font-bold ${
                                ses.proctorWarnings > 0 ? 'text-rose-700' : 'text-slate-600'
                              }`}
                            >
                              {ses.proctorWarnings} تنبيه
                            </span>
                          </td>
                          <td className="px-4 py-3 text-end">
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUpsertExamSession(proctorExamId, {
                                    studentId: ses.studentId,
                                    status: 're_allowed',
                                    eventText: 'إعادة السماح بالدخول بقرار المراقب',
                                  });
                                  setProctorActionNotice(
                                    `تم إعادة السماح للطالب ${st?.fullName ?? ''} بالدخول.`,
                                  );
                                }}
                                className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                إعادة السماح بالدخول
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedTimelineId(expanded ? null : ses.id)
                                }
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                {expanded ? 'إخفاء السجل' : 'السجل الزمني'}
                              </button>
                            </div>
                            {expanded && (
                              <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-2 text-start text-[11px] space-y-1">
                                {(ses.timelineEvents ?? []).map((ev, idx) => (
                                  <p key={idx} className="text-slate-700">
                                    <span className="font-mono-nums font-bold text-slate-900">
                                      [{ev.time}]
                                    </span>{' '}
                                    {ev.event}
                                  </p>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Submissions, Teacher Review/Grading & Documented Unlock */}
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">
                أوراق التسليم الموثقة، تصحيح الورقة البيضاء، واعتماد الدرجات النهائية
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="px-4 py-3">رقم الإيصال</th>
                    <th className="px-4 py-3">الطالب والوقت</th>
                    <th className="px-4 py-3">الدرجة والمراجعة</th>
                    <th className="px-4 py-3">حالة القفل</th>
                    <th className="px-4 py-3 text-end">إجراء المعلم / الإدارة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {proctorSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        لم يتم تسليم أي أوراق لهذا الامتحان حتى الآن.
                      </td>
                    </tr>
                  ) : (
                    proctorSubmissions.map((sub) => {
                      const st = studentById.get(sub.studentId);
                      return (
                        <tr key={sub.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono-nums font-bold text-blue-800">
                            {sub.receiptNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{st?.fullName ?? sub.studentId}</p>
                            <p className="font-mono-nums text-[11px] text-slate-500">
                              {sub.submittedAt} · صفحات بيضاء: {sub.blankSheetPages.length}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-mono-nums font-bold text-slate-900">
                              {sub.earnedObjectiveScore} / {sub.maxScore}
                            </p>
                            <p
                              className={`text-[11px] font-semibold ${
                                sub.manualGradingPending ? 'text-amber-700' : 'text-teal-700'
                              }`}
                            >
                              {sub.manualGradingPending
                                ? 'بانتظار مراجعة واعتماد المعلم'
                                : 'معتمد نهائياً'}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${
                                sub.locked
                                  ? 'border-slate-300 bg-slate-100 text-slate-800'
                                  : 'border-amber-300 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {sub.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                              <span>{sub.locked ? 'مقفول بعد التسليم' : 'مفتوح بمستند إداري'}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 text-end">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectingSubmission(sub);
                                setGradeFinalScore(String(sub.earnedObjectiveScore));
                                setGradeRemarks('');
                                setUnlockReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>معاينة الورقة والاعتماد</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Consent & Entry Verification Modal */}
      <Modal
        open={consentModalOpen}
        title="التحقق من الهوية والموافقة على بيئة الامتحان"
        onClose={() => setConsentModalOpen(false)}
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-slate-800 space-y-1">
            <p className="font-bold text-blue-950">تعليمات وضوابط الدخول:</p>
            <p>
              يتم توثيق وقت دخولك وحفظ إجاباتك تلقائياً. عند تفعيل المراقبة بالكاميرا، تُستخدم للمصادقة اللحظية أثناء الجلسة فقط. ويتوفر خيار بديل للمتابعة بدون كاميرا للحالات التقنية أو الأعذار الميسرة.
            </p>
          </div>

          <label className="flex items-center gap-2 font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="accent-blue-700"
            />
            <span>أوافق على ضوابط القاعة الامتحانية وتوثيق محاولتي</span>
          </label>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={!consentChecked}
              onClick={() => void enterExamRoom(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              متابعة بدون كاميرا — خيار متاح
            </button>
            <button
              type="button"
              disabled={!consentChecked}
              onClick={() => void enterExamRoom(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>دخول القاعة مع تفعيل الكاميرا</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Pre-Submit Summary Confirmation Modal */}
      <Modal
        open={confirmSubmitOpen}
        title="مراجعة نهائية قبل إغلاق وتسليم ورقة الامتحان"
        onClose={() => setConfirmSubmitOpen(false)}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded border border-teal-200 bg-teal-50 p-3">
              <p className="font-mono-nums text-lg font-bold text-teal-800">{answeredCount}</p>
              <p className="text-teal-700">أسئلة مجابة</p>
            </div>
            <div className="rounded border border-amber-200 bg-amber-50 p-3">
              <p className="font-mono-nums text-lg font-bold text-amber-800">{unansweredCount}</p>
              <p className="text-amber-700">أسئلة غير مجابة</p>
            </div>
            <div className="rounded border border-blue-200 bg-blue-50 p-3">
              <p className="font-mono-nums text-lg font-bold text-blue-800">{blankPages.length}</p>
              <p className="text-blue-700">صفحات الورقة البيضاء</p>
            </div>
          </div>

          <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 font-semibold text-amber-900">
            تنبيه مهم: بعد التأكيد سيتم قفل ورقة الإجابة وإصدار إيصال تسليم موثق، ولا يمكن التعديل إلا بفك قفل إداري مسبب.
          </p>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700"
            >
              العودة للمراجعة
            </button>
            <button
              type="button"
              disabled={submittingAttempt}
              onClick={() => void confirmFinalSubmit()}
              className="rounded-md bg-teal-700 px-5 py-2 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submittingAttempt ? 'جاري التوثيق والإرسال...' : 'تأكيد التسليم النهائي وإغلاق الورقة'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Inspect Submission & Teacher Grading Gate + Documented Unlock Modal */}
      <Modal
        open={Boolean(inspectingSubmission)}
        title={`مراجعة ورقة الطالب — ${inspectingSubmission?.receiptNumber ?? ''}`}
        onClose={() => setInspectingSubmission(null)}
      >
        {inspectingSubmission && (
          <div className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
            <div className="rounded border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-bold text-slate-900">
                الطالب: {studentById.get(inspectingSubmission.studentId)?.fullName ?? '—'}
              </p>
              <p className="font-mono-nums text-slate-600">
                الوقت: {inspectingSubmission.submittedAt} · الدرجة الموضوعية الأولية:{' '}
                {inspectingSubmission.earnedObjectiveScore} / {inspectingSubmission.maxScore}
              </p>
              {inspectingSubmission.auditNote && (
                <p className="font-semibold text-blue-800">{inspectingSubmission.auditNote}</p>
              )}
            </div>

            {/* Blank Sheet Pages Inspection */}
            {inspectingSubmission.blankSheetPages.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-slate-900">محتوى ورقة الإجابة البيضاء والمرفقات:</p>
                {inspectingSubmission.blankSheetPages.map((pg) => (
                  <div key={pg.pageNumber} className="rounded border border-slate-200 p-3 space-y-2">
                    <p className="font-bold text-blue-800">
                      صفحة {pg.pageNumber} ({pg.questionRef})
                    </p>
                    {pg.textAnswer && (
                      <p className="rounded bg-slate-50 p-2 text-slate-800 whitespace-pre-wrap">
                        {pg.textAnswer}
                      </p>
                    )}
                    {pg.drawingDataUrl && (
                      <div>
                        <p className="mb-1 text-[11px] font-semibold text-slate-500">الرسم الرقمي:</p>
                        <img
                          src={pg.drawingDataUrl}
                          alt={`رسم صفحة ${pg.pageNumber}`}
                          className="max-h-40 rounded border border-slate-200"
                        />
                      </div>
                    )}
                    {pg.uploadedFileName && (
                      <div>
                        <p className="text-[11px] font-semibold text-teal-700">
                          ملف مرفق: {pg.uploadedFileName}
                        </p>
                        {pg.uploadedPreviewUrl?.startsWith('data:image/') && (
                          <img
                            src={pg.uploadedPreviewUrl}
                            alt={pg.uploadedFileName}
                            className="mt-1 max-h-40 rounded border border-slate-200"
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Teacher Final Review & Grade Approval */}
            <div className="rounded border border-teal-200 bg-teal-50/40 p-3 space-y-2">
              <p className="font-bold text-teal-900">اعتماد المعلم للدرجة النهائية:</p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  max={inspectingSubmission.maxScore}
                  value={gradeFinalScore}
                  onChange={(e) => setGradeFinalScore(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono-nums"
                  placeholder="الدرجة النهائية"
                />
                <input
                  type="text"
                  value={gradeRemarks}
                  onChange={(e) => setGradeRemarks(e.target.value)}
                  placeholder="ملاحظات التصحيح للمعلم"
                  className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5"
                />
              </div>
              <button
                type="button"
                disabled={gradingBusy}
                onClick={async () => {
                  setGradingBusy(true);
                  try {
                    await onReviewSubmissionGrade(inspectingSubmission.id, {
                      finalScore: Number(gradeFinalScore) || 0,
                      remarks: gradeRemarks.trim() || 'تم التصحيح والمراجعة من المعلم',
                    });
                    setInspectingSubmission(null);
                    setProctorActionNotice('تم اعتماد الدرجة النهائية وترحيلها لسجل الطالب.');
                  } finally {
                    setGradingBusy(false);
                  }
                }}
                className="rounded bg-teal-700 px-4 py-1.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {gradingBusy ? 'جاري الاعتماد...' : 'اعتماد الدرجة النهائية وإشعار ولي الأمر'}
              </button>
            </div>

            {/* Documented Unlock Controls */}
            {inspectingSubmission.locked && (
              <div className="rounded border border-amber-200 bg-amber-50/50 p-3 space-y-2">
                <p className="font-bold text-amber-900">فك قفل الورقة (يتطلب سبباً إدارياً موثقاً):</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={unlockReason}
                    onChange={(e) => setUnlockReason(e.target.value)}
                    placeholder="اكتب السبب الإداري (مثلاً: انقطاع كهرباء موثق من المراقب)"
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    disabled={unlockBusy || !unlockReason.trim()}
                    onClick={async () => {
                      setUnlockBusy(true);
                      try {
                        await onUnlockExamSubmission(inspectingSubmission.id, {
                          reason: unlockReason.trim(),
                        });
                        setInspectingSubmission(null);
                        setProctorActionNotice('تم فك قفل التسليم وتوثيقه في سجل التدقيق.');
                      } finally {
                        setUnlockBusy(false);
                      }
                    }}
                    className="rounded bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    فك القفل
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

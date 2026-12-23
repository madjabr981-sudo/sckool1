import {
  BookOpen,
  Eraser,
  ExternalLink,
  Layers,
  Mic,
  Plus,
  Scissors,
  Sparkles,
  Square,
  Video,
  Volume2,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {api} from '../lib/api.ts';
import type {ClassPoll, OnlineExam, SchoolDatabase, StudioLesson, StudioSlide} from '../types.ts';

interface StudioClassroomViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateStudioLesson: (payload: Omit<StudioLesson, 'id' | 'createdAt'>) => Promise<void>;
  onSaveGeneratedExam: (payload: Omit<OnlineExam, 'id' | 'createdAt'>) => Promise<void>;
  onCreatePoll: (payload: {
    branchId: string;
    courseId: string;
    question: string;
    options: string[];
  }) => Promise<void>;
  onVotePoll: (id: string, optionIndex: number) => Promise<void>;
}

export function StudioClassroomView({
  data,
  selectedBranchId,
  onCreateStudioLesson,
  onSaveGeneratedExam,
  onCreatePoll,
  onVotePoll,
}: StudioClassroomViewProps) {
  const [activeTab, setActiveTab] = useState<'studio' | 'classroom'>('studio');

  // --- Studio Recording State (MediaRecorder) ---
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recorderError, setRecorderError] = useState('');

  // --- Studio Form & AI PDF/Text Transformer ---
  const [courseId, setCourseId] = useState(data.courses[0]?.id ?? '');
  const [unitTitle, setUnitTitle] = useState('الوحدة الأولى: المفاهيم الأساسية');
  const [chapterTitle, setChapterTitle] = useState('الفصل 1: التطبيقات العملية');
  const [lessonTitle, setLessonTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [accessLevel, setAccessLevel] = useState<'free' | 'subscribers'>('subscribers');
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(600);
  const [subtitleText, setSubtitleText] = useState('');
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [previewStudentName, setPreviewStudentName] = useState(
    data.students[0]?.fullName ?? 'يوسف فهد العلي',
  );
  const [meetingUrl, setMeetingUrl] = useState('');

  const [generatedSlides, setGeneratedSlides] = useState<StudioSlide[]>([]);
  const [audioSummaryScript, setAudioSummaryScript] = useState('');
  const [transforming, setTransforming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [studioMessage, setStudioMessage] = useState('');

  // --- Interactive Whiteboard State ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [penColor, setPenColor] = useState('#1d4ed8');
  const [penSize, setPenSize] = useState(3);
  const [eraserMode, setEraserMode] = useState(false);

  // --- Class Polls State ---
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptionA, setPollOptionA] = useState('نعم، واضح تماماً');
  const [pollOptionB, setPollOptionB] = useState('أحتاج توضيحاً إضافياً');
  const [creatingPoll, setCreatingPoll] = useState(false);

  const courses =
    selectedBranchId === 'all'
      ? data.courses
      : data.courses.filter((c) => c.branchId === selectedBranchId);
  const studioLessons =
    selectedBranchId === 'all'
      ? (data.studioLessons ?? [])
      : (data.studioLessons ?? []).filter((l) => l.branchId === selectedBranchId);
  const polls =
    selectedBranchId === 'all'
      ? (data.classPolls ?? [])
      : (data.classPolls ?? []).filter((p) => p.branchId === selectedBranchId);

  const courseNameById = new Map(data.courses.map((c) => [c.id, c.title]));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx && ctx.canvas.width > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [activeTab]);

  async function startRecording() {
    setRecorderError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video: true, audio: true});
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        void videoPreviewRef.current.play();
      }
      recordedChunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {type: 'video/webm'});
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch {
      setRecorderError(
        'تعذر الوصول إلى الكاميرا أو الميكروفون في هذا المتصفح. يمكنك مع ذلك تحويل النصوص وملفات الدرس ونشرها.',
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!lessonTitle) {
      setLessonTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    const text = await file.text();
    const cleaned = text.replace(/[^\u0600-\u06FFa-zA-Z0-9\s.,!?:\-()]/g, ' ').slice(0, 4500);
    setSourceText(cleaned || `محتوى مرفوع من الملف: ${file.name}`);
  }

  async function handleAiTransform() {
    if (!lessonTitle.trim() || !sourceText.trim()) return;
    setTransforming(true);
    setStudioMessage('');
    setRecorderError('');
    try {
      const res = await api.aiStudioTransform({
        title: lessonTitle.trim(),
        sourceText: sourceText.trim(),
      });
      setGeneratedSlides(res.slides);
      setAudioSummaryScript(res.audioSummaryScript);
      if (res.questions.length > 0 && courseId) {
        const course = data.courses.find((c) => c.id === courseId);
        await onSaveGeneratedExam({
          title: `اختبار الاستوديو: ${lessonTitle.trim()}`,
          courseId,
          branchId: course?.branchId ?? data.branches[0]?.id ?? 'br-1',
          durationMinutes: 10,
          randomize: true,
          questions: res.questions,
        });
      }
      setStudioMessage('تم إنشاء الشرائح التقديمية والملخص الصوتي والاختبار التفاعلي تلقائياً.');
    } catch (err) {
      setRecorderError(err instanceof Error ? err.message : 'تعذر التحويل بالذكاء الاصطناعي.');
    } finally {
      setTransforming(false);
    }
  }

  async function handlePublishLesson(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonTitle.trim() || !courseId) return;
    setPublishing(true);
    setStudioMessage('');
    try {
      const course = data.courses.find((c) => c.id === courseId);
      const branchId = course?.branchId ?? data.branches[0]?.id ?? 'br-1';
      const durationSec = Math.max(60, trimEndSec - trimStartSec);
      const durationLabel = `${String(Math.floor(durationSec / 60)).padStart(2, '0')}:${String(
        durationSec % 60,
      ).padStart(2, '0')}`;
      await onCreateStudioLesson({
        branchId,
        courseId,
        unitTitle,
        chapterTitle,
        title: lessonTitle.trim(),
        teacherName: data.teachers.find((t) => t.id === course?.teacherId)?.fullName ?? 'المعلم المعتمد',
        accessLevel,
        durationLabel,
        trimStartSec,
        trimEndSec,
        subtitleText: subtitleText || 'شرح تفاعلي مترجم ومزود بعناوين تعليمية.',
        audioSummaryScript,
        slides: generatedSlides,
        watermarkEnabled,
        meetingUrl,
        recordingSaved: Boolean(recordedVideoUrl),
      });
      setLessonTitle('');
      setSourceText('');
      setSubtitleText('');
      setGeneratedSlides([]);
      setAudioSummaryScript('');
      setStudioMessage('تم نشر الدرس في مكتبة الدورات بنجاح مع تطبيق إعدادات الوصول والعلامة المائية.');
    } finally {
      setPublishing(false);
    }
  }

  function speakText(text: string) {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    window.speechSynthesis.speak(utter);
  }

  // Whiteboard Pointer Handlers
  function getCanvasCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return {x: 0, y: 0};
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const {x, y} = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = eraserMode ? '#ffffff' : penColor;
    ctx.lineWidth = eraserMode ? 18 : penSize;
    ctx.lineCap = 'round';
    setIsDrawing(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const {x, y} = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    if (!pollQuestion.trim() || !courseId) return;
    setCreatingPoll(true);
    try {
      const course = data.courses.find((c) => c.id === courseId);
      await onCreatePoll({
        branchId: course?.branchId ?? data.branches[0]?.id ?? 'br-1',
        courseId,
        question: pollQuestion.trim(),
        options: [pollOptionA.trim(), pollOptionB.trim()].filter(Boolean),
      });
      setPollQuestion('');
    } finally {
      setCreatingPoll(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            استوديو المحتوى التعليمي والفصول التفاعلية
          </h2>
          <p className="text-xs text-slate-500">
            تسجيل وقص الدروس، توليد الشرائح والملخص الصوتي والاختبارات بالذكاء الاصطناعي، والسبورة والتصويت الحي
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              activeTab === 'studio' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            استوديو صناعة المحتوى
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('classroom')}
            className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              activeTab === 'classroom' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            الفصول التفاعلية والسبورة
          </button>
        </div>
      </div>

      {recorderError && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          {recorderError}
        </div>
      )}
      {studioMessage && (
        <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800">
          {studioMessage}
        </div>
      )}

      {activeTab === 'studio' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Video Recorder + Watermark Preview + Trim */}
            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">مسجل الدروس والعلامة المائية</h3>
                <span className="text-[11px] font-semibold text-blue-700">
                  {recording ? 'جاري التسجيل' : 'جاهز للتسجيل'}
                </span>
              </div>

              <div className="relative aspect-video overflow-hidden rounded-md border border-slate-800 bg-[#0b1736]">
                {recordedVideoUrl && !recording ? (
                  <video src={recordedVideoUrl} controls className="h-full w-full object-cover" />
                ) : (
                  <video ref={videoPreviewRef} muted className="h-full w-full object-cover" />
                )}
                {watermarkEnabled && (
                  <div className="pointer-events-none absolute bottom-3 end-3 rounded bg-slate-950/65 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                    خاص بالطالب: {previewStudentName}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!recording ? (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>بدء تسجيل الدرس</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-md bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 whitespace-nowrap"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>إيقاف التسجيل</span>
                  </button>
                )}

                <select
                  value={previewStudentName}
                  onChange={(e) => setPreviewStudentName(e.target.value)}
                  className="flex-1 rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  aria-label="اسم الطالب في العلامة المائية"
                >
                  {data.students.map((s) => (
                    <option key={s.id} value={s.fullName}>
                      علامة مائية: {s.fullName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Video Trim Controls */}
              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <label className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                    <Scissors className="h-3 w-3" />
                    <span>قص البداية (ثانية)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={trimStartSec}
                    onChange={(e) => setTrimStartSec(Number(e.target.value) || 0)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 font-semibold text-slate-700">
                    <Scissors className="h-3 w-3" />
                    <span>قص النهاية (ثانية)</span>
                  </label>
                  <input
                    type="number"
                    min={30}
                    value={trimEndSec}
                    onChange={(e) => setTrimEndSec(Number(e.target.value) || 600)}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono-nums"
                  />
                </div>
              </div>
            </section>

            {/* Course/Unit/Chapter & AI PDF/Content Converter */}
            <form
              onSubmit={handlePublishLesson}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  تنظيم الدورات والتحويل الذكي للملفات والنصوص
                </h3>
                <label className="cursor-pointer rounded border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 hover:bg-blue-100">
                  <span>استيراد نص / ملف درس (TXT/PDF)</span>
                  <input
                    type="file"
                    accept=".txt,.md,.pdf"
                    onChange={(e) => void handleFileUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">الدورة / المقرر</label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">الوحدة</label>
                  <input
                    type="text"
                    value={unitTitle}
                    onChange={(e) => setUnitTitle(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">الفصل</label>
                  <input
                    type="text"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">عنوان الدرس</label>
                  <input
                    type="text"
                    required
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="مثال: تطبيقات المشتقات في الفيزياء"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">صلاحية النشر</label>
                  <select
                    value={accessLevel}
                    onChange={(e) => setAccessLevel(e.target.value as 'free' | 'subscribers')}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    <option value="subscribers">للمشتركين فقط</option>
                    <option value="free">متاح مجاناً</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  النص العلمي للدرس (لتحويله تلقائياً إلى شرائح + ملخص صوتي + اختبار)
                </label>
                <textarea
                  rows={3}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="الصق فقرة من الكتاب أو المذكرة..."
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    عناوين وترجمة مصاحبة للفيديو
                  </label>
                  <input
                    type="text"
                    value={subtitleText}
                    onChange={(e) => setSubtitleText(e.target.value)}
                    placeholder="أدخل نص الترجمة أو العناوين الرئيسية"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    رابط الحصة الافتراضية (اختياري)
                  </label>
                  <input
                    type="url"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    placeholder="https://meet.jit.si/..."
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-mono-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={watermarkEnabled}
                    onChange={(e) => setWatermarkEnabled(e.target.checked)}
                    className="accent-blue-700"
                  />
                  <span>حماية الفيديو بعلامة مائية باسم الطالب</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={transforming || !lessonTitle.trim() || !sourceText.trim()}
                    onClick={() => void handleAiTransform()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{transforming ? 'جاري التحويل...' : 'توليد شرائح + صوت + اختبار AI'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={publishing || !lessonTitle.trim()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{publishing ? 'جاري النشر...' : 'نشر في الدورة'}</span>
                  </button>
                </div>
              </div>

              {(generatedSlides.length > 0 || audioSummaryScript) && (
                <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs">
                  {audioSummaryScript && (
                    <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-2">
                      <p className="text-slate-700">
                        <strong className="text-slate-900">الملخص الصوتي: </strong>
                        {audioSummaryScript}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakText(audioSummaryScript)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-blue-700 shrink-0"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>تشغيل</span>
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {generatedSlides.map((s, idx) => (
                      <div key={idx} className="rounded border border-slate-200 bg-white p-3">
                        <p className="font-bold text-blue-800">
                          شريحة {idx + 1}: {s.heading}
                        </p>
                        <ul className="mt-1 list-disc ps-4 text-slate-600">
                          {s.bullets.map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Published Courses & Units Directory */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
              <Layers className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">
                أرشيف الدروس المنظمة (دورات / وحدات / فصول)
              </h3>
            </div>
            <div className="divide-y divide-slate-200">
              {studioLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900">{lesson.title}</p>
                    <p className="text-slate-600">
                      {courseNameById.get(lesson.courseId) ?? 'مقرر'} · {lesson.unitTitle} ·{' '}
                      {lesson.chapterTitle}
                    </p>
                    <p className="text-slate-500">
                      {lesson.teacherName} · المدة{' '}
                      <span className="font-mono-nums">{lesson.durationLabel}</span> ·{' '}
                      <span className={lesson.accessLevel === 'free' ? 'text-teal-700 font-semibold' : 'text-blue-700 font-semibold'}>
                        {lesson.accessLevel === 'free' ? 'مجاني' : 'للمشتركين فقط'}
                      </span>
                      {lesson.watermarkEnabled ? ' · علامة مائية مفعلة' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {lesson.audioSummaryScript && (
                      <button
                        type="button"
                        onClick={() => speakText(lesson.audioSummaryScript)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>ملخص صوتي</span>
                      </button>
                    )}
                    {lesson.meetingUrl && (
                      <a
                        href={lesson.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-3 py-1.5 font-semibold text-blue-800 hover:bg-blue-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>رابط الجلسة</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* Interactive Classroom Tab: Whiteboard + Polls + Attendance */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Whiteboard */}
          <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">السبورة التفاعلية المباشرة</h3>
                <p className="text-[11px] text-slate-500">
                  ارسم واكتب المعادلات والرسوم التوضيحية أثناء الحصة
                </p>
              </div>
              <div className="flex items-center gap-2">
                {['#1d4ed8', '#0f766e', '#be123c', '#0f172a'].map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setEraserMode(false);
                      setPenColor(color);
                    }}
                    className={`h-5 w-5 rounded border ${
                      !eraserMode && penColor === color ? 'ring-2 ring-blue-600' : 'border-slate-300'
                    }`}
                    style={{backgroundColor: color}}
                    aria-label="اختيار لون القلم"
                  />
                ))}
                <select
                  value={penSize}
                  onChange={(e) => setPenSize(Number(e.target.value))}
                  className="rounded border border-slate-300 px-2 py-1 text-xs"
                  aria-label="سمك الخط"
                >
                  <option value={2}>دقيق</option>
                  <option value={4}>متوسط</option>
                  <option value={8}>عريض</option>
                </select>
                <button
                  type="button"
                  onClick={() => setEraserMode(!eraserMode)}
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-semibold ${
                    eraserMode
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-300 text-slate-700'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>ممحاة</span>
                </button>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  مسح السبورة
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={720}
              height={360}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={() => setIsDrawing(false)}
              onPointerLeave={() => setIsDrawing(false)}
              className="w-full cursor-crosshair touch-none rounded-md border border-slate-300 bg-white"
            />
          </section>

          {/* Live Polls & Quick Class Tools */}
          <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <BookOpen className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">التصويت الفوري واستطلاعات الحصة</h3>
            </div>

            <form onSubmit={handleCreatePoll} className="space-y-2.5 text-xs">
              <input
                type="text"
                required
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="سؤال تصويت سريع للطلاب..."
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={pollOptionA}
                  onChange={(e) => setPollOptionA(e.target.value)}
                  className="rounded-md border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  required
                  value={pollOptionB}
                  onChange={(e) => setPollOptionB(e.target.value)}
                  className="rounded-md border border-slate-300 px-2.5 py-1.5"
                />
              </div>
              <button
                type="submit"
                disabled={creatingPoll}
                className="w-full rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {creatingPoll ? 'جاري النشر...' : 'إطلاق تصويت فوري للطلاب'}
              </button>
            </form>

            <div className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
              {polls.map((poll: ClassPoll) => {
                const totalVotes = Math.max(
                  1,
                  poll.options.reduce((sum, o) => sum + o.votes, 0),
                );
                return (
                  <div key={poll.id} className="space-y-2 py-3 text-xs">
                    <p className="font-bold text-slate-900">{poll.question}</p>
                    <div className="space-y-1.5">
                      {poll.options.map((opt, idx) => {
                        const pct = Math.round((opt.votes / totalVotes) * 100);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => void onVotePoll(poll.id, idx)}
                            className="block w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-start hover:border-blue-400"
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{opt.label}</span>
                              <span className="font-mono-nums text-blue-700">
                                {opt.votes} صوت ({pct}%)
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

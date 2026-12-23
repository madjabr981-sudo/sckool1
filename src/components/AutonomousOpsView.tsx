import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileBarChart2,
  Mic,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {downloadCsv, formatCurrency} from '../lib/api.ts';
import type {AdminTask, SchoolDatabase} from '../types.ts';

interface AutonomousOpsViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  onCreateTask: (payload: Omit<AdminTask, 'id' | 'status'>) => Promise<void>;
  onUpdateTask: (id: string, status: AdminTask['status']) => Promise<void>;
}

export function AutonomousOpsView({
  data,
  selectedBranchId,
  onCreateTask,
  onUpdateTask,
}: AutonomousOpsViewProps) {
  const currency = data.settings?.currency ?? 'ر.س';
  const [tab, setTab] = useState<'autonomous' | 'planning'>('autonomous');

  // Task Modal/Form state
  const [taskTitle, setTaskTitle] = useState('');
  const [assignee, setAssignee] = useState(data.teachers[0]?.fullName ?? 'الإدارة المركزية');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [priority, setPriority] = useState<'high' | 'normal'>('high');
  const [taskBranchId, setTaskBranchId] = useState(
    selectedBranchId === 'all' ? (data.branches[0]?.id ?? 'br-1') : selectedBranchId,
  );
  const [savingTask, setSavingTask] = useState(false);

  // Voice Command with Explicit Confirmation
  const [voiceInput, setVoiceInput] = useState('');
  const [listening, setListening] = useState(false);
  const [pendingVoiceCommand, setPendingVoiceCommand] = useState<{
    intent: 'create_task' | 'export_report';
    summary: string;
    title?: string;
  } | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState('');

  // Predictive Planning Scenario Controls
  const [growthScenarioPct, setGrowthScenarioPct] = useState(14);
  const [maxClassSize, setMaxClassSize] = useState(25);

  const branchNameById = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );
  const teacherNameById = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t.fullName])),
    [data.teachers],
  );
  const studentNameById = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.fullName])),
    [data.students],
  );

  const courses =
    selectedBranchId === 'all'
      ? data.courses
      : data.courses.filter((c) => c.branchId === selectedBranchId);
  const students =
    selectedBranchId === 'all'
      ? data.students
      : data.students.filter((s) => s.branchId === selectedBranchId);
  const teachers =
    selectedBranchId === 'all'
      ? data.teachers
      : data.teachers.filter((t) => t.branchId === selectedBranchId);
  const invoices =
    selectedBranchId === 'all'
      ? data.invoices
      : data.invoices.filter((i) => i.branchId === selectedBranchId);
  const tasks =
    selectedBranchId === 'all'
      ? (data.adminTasks ?? [])
      : (data.adminTasks ?? []).filter((t) => t.branchId === selectedBranchId);
  const grades =
    selectedBranchId === 'all'
      ? data.grades
      : data.grades.filter((g) => g.branchId === selectedBranchId);

  // 1. Real Schedule Conflict Detection (Teachers or Rooms sharing exact schedule slot)
  const scheduleConflicts = useMemo(() => {
    const conflicts: Array<{
      id: string;
      type: 'معلم' | 'قاعة';
      resource: string;
      schedule: string;
      courseA: string;
      courseB: string;
    }> = [];
    for (let i = 0; i < courses.length; i++) {
      for (let j = i + 1; j < courses.length; j++) {
        const a = courses[i];
        const b = courses[j];
        if (a.schedule.trim() === b.schedule.trim()) {
          if (a.teacherId === b.teacherId) {
            conflicts.push({
              id: `${a.id}-${b.id}-t`,
              type: 'معلم',
              resource: teacherNameById.get(a.teacherId) ?? 'معلم',
              schedule: a.schedule,
              courseA: a.title,
              courseB: b.title,
            });
          }
          if (a.branchId === b.branchId && a.room.trim() === b.room.trim()) {
            conflicts.push({
              id: `${a.id}-${b.id}-r`,
              type: 'قاعة',
              resource: a.room,
              schedule: a.schedule,
              courseA: a.title,
              courseB: b.title,
            });
          }
        }
      }
    }
    return conflicts;
  }, [courses, teacherNameById]);

  // 2. Proactive Early Warnings
  const earlyWarnings = useMemo(() => {
    const list: Array<{id: string; area: string; severity: 'high' | 'medium'; message: string; suggestion: string}> = [];

    const overdueInvoices = invoices.filter((i) => i.status === 'overdue');
    if (overdueInvoices.length > 0) {
      list.push({
        id: 'w-inv',
        area: 'المالية',
        severity: 'high',
        message: `${overdueInvoices.length} فواتير متأخرة بإجمالي ${formatCurrency(
          overdueInvoices.reduce((s, i) => s + i.amount, 0),
          currency,
        )}`,
        suggestion: 'إرسال تذكير سداد إلكتروني عبر بوابة ولي الأمر',
      });
    }

    const gradeDropStudents = grades.filter(
      (g) => g.previousScore !== undefined && g.score < g.previousScore - 7,
    );
    for (const g of gradeDropStudents) {
      list.push({
        id: `w-drop-${g.id}`,
        area: 'الأكاديمي',
        severity: 'high',
        message: `تراجع ملحوظ في مستوى ${studentNameById.get(g.studentId) ?? 'طالب'} (${g.previousScore} -> ${g.score})`,
        suggestion: 'تفعيل برنامج تقوية فردي وإشعار المعلم وولي الأمر',
      });
    }

    const lowStock = (data.storeProducts ?? []).filter((p) => p.stock < 20);
    if (lowStock.length > 0) {
      list.push({
        id: 'w-stock',
        area: 'المخزون',
        severity: 'medium',
        message: `${lowStock.length} أصناف في المتجر قاربت على النفاد`,
        suggestion: 'إصدار طلب توريد مبكر قبل ذروة الفصل',
      });
    }

    const expiringTeachers = teachers.filter((t) => t.contractEndsAt && t.contractEndsAt <= '2026-12-31');
    if (expiringTeachers.length > 0) {
      list.push({
        id: 'w-hr',
        area: 'الموارد البشرية',
        severity: 'medium',
        message: `${expiringTeachers.length} عقود كادر تعليمي تقترب من التجديد`,
        suggestion: 'جدولة مراجعة الأداء وتجديد العقود',
      });
    }

    return list;
  }, [invoices, grades, data.storeProducts, teachers, currency, studentNameById]);

  const overdueTasksCount = tasks.filter((t) => t.status === 'overdue').length;

  // 3. Predictive Planning Forecasts (with Explicit Basis & Confidence)
  const planningForecast = useMemo(() => {
    const activeStudents = Math.max(1, students.length);
    const projectedStudents = Math.round(activeStudents * (1 + growthScenarioPct / 100));
    const currentRatio = activeStudents / Math.max(1, teachers.length);
    const projectedTeachersNeeded = Math.max(
      teachers.length,
      Math.ceil(projectedStudents / Math.max(10, Math.min(20, currentRatio))),
    );
    const additionalTeachers = Math.max(0, projectedTeachersNeeded - teachers.length);
    const projectedSections = Math.ceil(projectedStudents / Math.max(15, maxClassSize));
    const currentRooms = Math.max(1, courses.length);
    const extraRoomsNeeded = Math.max(0, projectedSections - currentRooms);
    const textbooksNeeded = projectedStudents * 6;
    const currentPaid = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0);
    const currentExpenses = (data.expenses ?? []).reduce((s, e) => s + e.amount, 0);
    const avgFeePerStudent = Math.round((currentPaid || activeStudents * 12000) / activeStudents);
    const projectedRevenue = projectedStudents * avgFeePerStudent;
    const projectedExpenses = Math.round(
      (currentExpenses + teachers.reduce((s, t) => s + t.monthlySalary, 0)) * (1 + growthScenarioPct / 180),
    );
    const renewalRateEstimate = Math.max(
      75,
      Math.min(97, Math.round(92 - earlyWarnings.length * 1.5)),
    );

    const dataPointsCount = students.length + grades.length + invoices.length + data.attendance.length;
    const confidencePct = Math.min(92, Math.max(68, 65 + Math.floor(dataPointsCount / 2)));

    return {
      projectedStudents,
      additionalTeachers,
      projectedTeachersNeeded,
      projectedSections,
      extraRoomsNeeded,
      textbooksNeeded,
      projectedRevenue,
      projectedExpenses,
      renewalRateEstimate,
      confidencePct,
      dataPointsCount,
    };
  }, [
    students.length,
    growthScenarioPct,
    teachers,
    maxClassSize,
    courses.length,
    invoices,
    data.expenses,
    earlyWarnings.length,
    grades.length,
    data.attendance.length,
  ]);

  function handleVoiceListen() {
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
      setVoiceFeedback('المتصفح لا يدعم الميكروفون المباشر، يمكنك كتابة الأمر الصوتي أدناه وتأكيده.');
      return;
    }
    setListening(true);
    const rec = new SpeechRec();
    rec.lang = 'ar-SA';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript ?? '';
      if (text) {
        setVoiceInput(text);
        prepareVoiceConfirmation(text);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  function prepareVoiceConfirmation(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setVoiceFeedback('');
    if (clean.includes('تقرير') || clean.includes('ملخص') || clean.includes('تصدير')) {
      setPendingVoiceCommand({
        intent: 'export_report',
        summary: 'تصدير التقرير التنفيذي اليومي للعمليات والحضور بصيغة CSV',
      });
    } else {
      setPendingVoiceCommand({
        intent: 'create_task',
        summary: `إضافة مهمة إدارية جديدة: "${clean}"`,
        title: clean,
      });
    }
  }

  async function confirmVoiceCommand() {
    if (!pendingVoiceCommand) return;
    if (pendingVoiceCommand.intent === 'export_report') {
      exportAutonomousReport();
      setVoiceFeedback('تم تنفيذ الأمر بعد التأكيد: تم تحميل التقرير اليومي بنجاح.');
    } else if (pendingVoiceCommand.title) {
      await onCreateTask({
        branchId: taskBranchId,
        title: pendingVoiceCommand.title,
        assignee,
        dueDate,
        priority: 'high',
      });
      setVoiceFeedback('تم تنفيذ الأمر بعد التأكيد: أُضيفت المهمة إلى قائمة المتابعة الإدارية.');
    }
    setPendingVoiceCommand(null);
    setVoiceInput('');
  }

  function exportAutonomousReport() {
    downloadCsv(
      `autonomous-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['المؤشر', 'القيمة', 'الملاحظة'],
      [
        ['عدد الطلاب النشطين', students.length, 'إجمالي النطاق المختار'],
        ['تعارضات الجداول المكتشفة', scheduleConflicts.length, 'معلمون وقاعات'],
        ['تنبيهات المخاطر المبكرة', earlyWarnings.length, 'مالية وأكاديمية'],
        ['المهام المتأخرة', overdueTasksCount, 'تحتاج معالجة'],
        ['الطلاب المتوقعون (السيناريو)', planningForecast.projectedStudents, `نمو ${growthScenarioPct}%`],
      ],
    );
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setSavingTask(true);
    try {
      await onCreateTask({
        branchId: taskBranchId,
        title: taskTitle.trim(),
        assignee,
        dueDate,
        priority,
      });
      setTaskTitle('');
    } finally {
      setSavingTask(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            المدرسة ذاتية الإدارة والتخطيط التنبؤي
          </h2>
          <p className="text-xs text-slate-500">
            مراقبة حية للمدرسة، كشف التعارضات والمهام المتأخرة، مساعد صوتي مؤكد، وتقديرات التخطيط المستقبلي
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('autonomous')}
              className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'autonomous' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              الإدارة الذاتية والتنبيهات
            </button>
            <button
              type="button"
              onClick={() => setTab('planning')}
              className={`rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === 'planning' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              التنبؤ والتخطيط المدرسي
            </button>
          </div>

          <button
            type="button"
            onClick={exportAutonomousReport}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileBarChart2 className="h-3.5 w-3.5" />
            <span>تقرير تلقائي CSV</span>
          </button>
        </div>
      </div>

      {tab === 'autonomous' ? (
        <div className="space-y-6">
          {/* Live Status Strip */}
          <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">حالة التشغيل اللحظي</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-teal-700">
                {data.branches.filter((b) => b.status === 'active').length}/{data.branches.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">فروع في حالة تشغيل مستقرة</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">تعارضات الجداول والقاعات</p>
              <p
                className={`mt-2 font-mono-nums text-2xl font-bold ${
                  scheduleConflicts.length > 0 ? 'text-rose-700' : 'text-teal-700'
                }`}
              >
                {scheduleConflicts.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">فحص آلي لتداخل المعلمين والقاعات</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">تنبيهات استباقية</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-amber-700">
                {earlyWarnings.length}
              </p>
              <p className="mt-1 text-xs text-slate-600">مشكلات محتملة تم رصدها مبكراً</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">مهام إدارية متأخرة</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-rose-700">
                {overdueTasksCount}
              </p>
              <p className="mt-1 text-xs text-slate-600">من إجمالي {tasks.length} مهام مجدولة</p>
            </div>
          </section>

          {/* Voice Command Assistant with Explicit Confirmation */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  المساعد الصوتي الإداري (مع بوابة تأكيد قبل التنفيذ)
                </h3>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                ينفذ الأوامر المسموح بها بعد موافقتك الصريحة
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceListen}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  listening
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Mic className="h-4 w-4" />
                <span>{listening ? 'جاري الاستماع...' : 'تحدث بالأمر'}</span>
              </button>
              <input
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                placeholder="مثال: تصدير التقرير اليومي أو جدولة صيانة مختبر الحاسب..."
                className="min-w-[240px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-blue-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => prepareVoiceConfirmation(voiceInput)}
                disabled={!voiceInput.trim()}
                className="rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                معاينة الأمر للتأكيد
              </button>
            </div>

            {pendingVoiceCommand && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs">
                <p className="font-semibold text-amber-900">
                  تأكيد التنفيذ: {pendingVoiceCommand.summary}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingVoiceCommand(null)}
                    className="rounded border border-amber-300 bg-white px-3 py-1 font-semibold text-slate-700"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmVoiceCommand()}
                    className="rounded bg-teal-700 px-3 py-1 font-semibold text-white hover:bg-teal-800"
                  >
                    تأكيد وتنفيذ الآن
                  </button>
                </div>
              </div>
            )}

            {voiceFeedback && (
              <p className="text-xs font-semibold text-teal-700">{voiceFeedback}</p>
            )}
          </section>

          {/* Split: Proactive Alerts + Schedule Conflict Scanner */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
              <div className="border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">
                  تنبيهات ذكية واقتراحات إدارية مبنية على البيانات
                </h3>
              </div>
              {earlyWarnings.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  لا توجد مخاطر تشغيلية أو أكاديمية مسجلة حالياً.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {earlyWarnings.map((w) => (
                    <div key={w.id} className="space-y-1 px-5 py-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{w.message}</span>
                        <span
                          className={`font-semibold whitespace-nowrap shrink-0 ${
                            w.severity === 'high' ? 'text-rose-700' : 'text-amber-700'
                          }`}
                        >
                          {w.area}
                        </span>
                      </div>
                      <p className="text-slate-600">الإجراء المقترح: {w.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
              <div className="border-b border-slate-200 px-5 py-4">
                <h3 className="text-sm font-bold text-slate-900">
                  مكتشف تعارضات جداول المعلمين والقاعات
                </h3>
              </div>
              {scheduleConflicts.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="h-6 w-6 text-teal-600" />
                  <p className="font-semibold text-slate-800">
                    لا توجد تعارضات زمنية بين المعلمين أو القاعات في الجدول الحالي
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {scheduleConflicts.map((c) => (
                    <div key={c.id} className="space-y-1 px-5 py-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-bold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>تعارض {c.type}: {c.resource}</span>
                        </span>
                        <span className="font-mono-nums text-slate-500">{c.schedule}</span>
                      </div>
                      <p className="text-slate-700">
                        تداخل بين ({c.courseA}) و ({c.courseB}) — يُقترح نقل أحد المقررين لقاعة أو وقت بديل.
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Admin Tasks Tracker */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">متابعة المهام الإدارية والتنفيذية</h3>
            </div>
            <form
              onSubmit={handleCreateTask}
              className="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-12"
            >
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="عنوان المهمة الإدارية الجديدة..."
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4 focus:border-blue-700 focus:outline-none"
              />
              <input
                type="text"
                required
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="المسؤول"
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2 focus:border-blue-700 focus:outline-none"
              />
              <select
                value={taskBranchId}
                onChange={(e) => setTaskBranchId(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs sm:col-span-2"
              >
                {data.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.city}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono-nums sm:col-span-2"
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'high' | 'normal')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs sm:col-span-1"
              >
                <option value="high">عاجل</option>
                <option value="normal">عادي</option>
              </select>
              <button
                type="submit"
                disabled={savingTask}
                className="inline-flex items-center justify-center gap-1 rounded-md bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:col-span-1 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إسناد</span>
              </button>
            </form>

            <div className="divide-y divide-slate-200">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{task.title}</p>
                    <p className="mt-0.5 text-slate-500">
                      المسؤول: <span className="font-medium text-slate-800">{task.assignee}</span> ·{' '}
                      {branchNameById.get(task.branchId) ?? '—'} · استحقاق{' '}
                      <span className="font-mono-nums">{task.dueDate}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-semibold ${
                        task.status === 'completed'
                          ? 'text-teal-700'
                          : task.status === 'overdue'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {task.status === 'completed'
                        ? 'منجزة'
                        : task.status === 'overdue'
                          ? 'متأخرة'
                          : 'قيد التنفيذ'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateTask(
                          task.id,
                          task.status === 'completed' ? 'pending' : 'completed',
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {task.status === 'completed' ? 'إعادة فتح' : 'إتمام'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        /* Predictive Planning Tab */
        <div className="space-y-6">
          {/* Scenario Inputs + Confidence Disclosure */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  معاملات محاكاة التخطيط للعام الدراسي القادم
                </h3>
              </div>
              <p className="text-xs font-semibold text-blue-800 font-mono-nums">
                درجة الثقة الإحصائية: {planningForecast.confidencePct}% · الأساس: {planningForecast.dataPointsCount} سجل فعلي
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                  <span>نسبة النمو المتوقعة في تسجيل الطلاب</span>
                  <span className="font-mono-nums text-blue-700">+{growthScenarioPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={growthScenarioPct}
                  onChange={(e) => setGrowthScenarioPct(Number(e.target.value))}
                  className="w-full accent-blue-700"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                  <span>متوسط سعة الشعبة الدراسية</span>
                  <span className="font-mono-nums text-teal-700">{maxClassSize} طالب/شعبة</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={35}
                  value={maxClassSize}
                  onChange={(e) => setMaxClassSize(Number(e.target.value))}
                  className="w-full accent-teal-700"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              ملاحظة حوكمة: هذه الأرقام تقديرات تحليلية لدعم قرار مجلس الإدارة وليست قرارات تنفيذية تلقائية.
            </p>
          </section>

          {/* Forecast Outputs */}
          <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x rtl:lg:divide-x-reverse">
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">الطلاب المتوقعون</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-blue-700">
                {planningForecast.projectedStudents}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                بزيادة {planningForecast.projectedStudents - students.length} طالب · نسبة تجديد {planningForecast.renewalRateEstimate}%
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">الاحتياج من المعلمين والشعب</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-slate-900">
                {planningForecast.projectedTeachersNeeded} معلم
              </p>
              <p className="mt-1 text-xs text-amber-700 font-semibold tabular-nums">
                توصية توظيف: +{planningForecast.additionalTeachers} معلم · {planningForecast.extraRoomsNeeded} شعب إضافية
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">احتياج الكتب والقرطاسية</p>
              <p className="mt-2 font-mono-nums text-2xl font-bold text-teal-700">
                {planningForecast.textbooksNeeded}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                مجموعة كتب/مقررات لـ {planningForecast.projectedSections} شعبة
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold text-slate-500">تقدير الإيرادات والمصروفات</p>
              <p className="mt-2 font-mono-nums text-xl font-bold text-teal-700">
                {formatCurrency(planningForecast.projectedRevenue, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                مصروفات تقديرية: {formatCurrency(planningForecast.projectedExpenses, currency)}
              </p>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-4 w-4 text-blue-700" />
              <h3 className="text-sm font-bold text-slate-900">التوصيات التنفيذية لخطة التوسع</h3>
            </div>
            <div className="divide-y divide-slate-200 text-xs">
              <div className="flex items-center justify-between py-2.5">
                <span className="font-semibold text-slate-800">الحاجة لفتح فصول / شعب إضافية</span>
                <span className="font-mono-nums font-bold text-blue-700">
                  {planningForecast.extraRoomsNeeded > 0
                    ? `يوصى بافتتاح ${planningForecast.extraRoomsNeeded} قاعة إضافية`
                    : 'السعة الحالية كافية'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-semibold text-slate-800">خطة استقطاب الكادر في الموارد البشرية</span>
                <span className="font-mono-nums font-bold text-teal-700">
                  {planningForecast.additionalTeachers > 0
                    ? `فتح ${planningForecast.additionalTeachers} شواغر تدريسية مبكراً`
                    : 'الكادر الحالي متوازن'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-semibold text-slate-800">معدل تجديد الاشتراكات المتوقع</span>
                <span className="font-mono-nums font-bold text-slate-900">
                  {planningForecast.renewalRateEstimate}% (أساس التقدير: الفواتير والرضا السلوكي)
                </span>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

import {GoogleGenAI, Type} from '@google/genai';
import type {
  BulkImportExtractedRow,
  ExamQuestion,
  QuestionType,
  SchoolDatabase,
  StudioSlide,
  UserRole,
  VirtualAgentRole,
} from '../src/types.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'مفتاح الذكاء الاصطناعي (GEMINI_API_KEY) غير مفعّل في إعدادات البيئة (Settings > Secrets).',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildCompactContext(db: SchoolDatabase, branchId: string): string {
  const branchScope =
    branchId === 'all' ? db.branches : db.branches.filter((b) => b.id === branchId);
  const students =
    branchId === 'all' ? db.students : db.students.filter((s) => s.branchId === branchId);
  const teachers =
    branchId === 'all' ? db.teachers : db.teachers.filter((t) => t.branchId === branchId);
  const invoices =
    branchId === 'all' ? db.invoices : db.invoices.filter((i) => i.branchId === branchId);
  const expenses =
    branchId === 'all' ? db.expenses : db.expenses.filter((e) => e.branchId === branchId);
  const grades =
    branchId === 'all' ? db.grades : db.grades.filter((g) => g.branchId === branchId);
  const attendance =
    branchId === 'all' ? db.attendance : db.attendance.filter((a) => a.branchId === branchId);

  const paidRevenue = invoices
    .filter((i) => i.status === 'paid')
    .reduce((sum, i) => sum + i.amount, 0);
  const unpaidRevenue = invoices
    .filter((i) => i.status !== 'paid')
    .reduce((sum, i) => sum + i.amount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  return JSON.stringify({
    companyName: db.companyName,
    academicYear: db.academicYear,
    schoolsCount: branchScope.length,
    schools: branchScope.map((b) => ({
      name: b.name,
      city: b.city,
      capacity: b.capacity,
      plan: b.subscriptionPlan,
    })),
    studentsCount: students.length,
    teachersCount: teachers.length,
    attendancePresent: attendance.filter((a) => a.status === 'present').length,
    attendanceTotal: attendance.length,
    paidRevenue,
    unpaidRevenue,
    totalExpenses,
    averageScorePct:
      grades.length > 0
        ? Math.round(
            grades.reduce((s, g) => s + (g.score / Math.max(1, g.maxScore)) * 100, 0) /
              grades.length,
          )
        : 0,
  });
}

const AGENT_PERSONA_INSTRUCTIONS: Record<VirtualAgentRole, string> = {
  smart_principal:
    'دورك: المدير الذكي — تساعد مدير المدرسة في قراءة التقارير التنفيذية، مؤشرات الأداء، وملاحظات الكادر والانضباط العام.',
  smart_vice_principal:
    'دورك: المعاون الذكي — تتابع المهام الإدارية المتأخرة، مواعيد الاجتماعات، جدول الحصص، وسد الفجوات التشغيلية اليومية.',
  smart_teacher:
    'دورك: المدرس الذكي — تشرح المفاهيم التعليمية وتقترح خطط الدروس والأنشطة الصفية، وتعتمد على المناهج المعتمدة.',
  exam_assistant:
    'دورك: مساعد الامتحانات — تساعد المعلمين في بناء بنوك الأسئلة وتوزيع الدرجات وتجهيز النماذج المتكافئة مع تأكيد ضرورة مراجعة المعلم.',
  student_counselor:
    'دورك: المرشد الطلابي — تتابع تقدم الطالب الدراسي والسلوكي وتقدم خطط تحفيز ومراجعة إيجابية دون إصدار عقوبات.',
  parent_assistant:
    'دورك: مساعد ولي الأمر — تجيب عن استفسارات ولي الأمر المسموح بها (الحضور، الدرجات، المواعيد، الرسوم المستحقة للطالب) مع احترام خصوصية المدرسة.',
  smart_accountant:
    'دورك: المحاسب الذكي — تحلل الإيرادات والرسوم المتأخرة والمصروفات وتوضح مسيّرات مستحقات الكادر بدقة مالية.',
  admissions_officer:
    'دورك: موظف التسجيل الذكي — تساعد المتقدمين وأولياء الأمور في خطوات القبول، الطاقة الاستيعابية للصفوف، والأوراق المطلوبة.',
  tech_support:
    'دورك: مسؤول الدعم الفني — تشرح استخدام ميزات النظام والامتحانات الإلكترونية والكاميرا وحل المشكلات الشائعة خطوة بخطوة.',
};

export async function askRoleAssistant(
  db: SchoolDatabase,
  params: {
    role: UserRole;
    branchId: string;
    question: string;
    studentId?: string;
    agentRole?: VirtualAgentRole;
  },
): Promise<string> {
  const ai = getAiClient();
  const context = buildCompactContext(db, params.branchId);

  let studentSummary = '';
  if (params.studentId) {
    const student = db.students.find((s) => s.id === params.studentId);
    if (student) {
      const sGrades = db.grades.filter((g) => g.studentId === student.id);
      const sAtt = db.attendance.filter((a) => a.studentId === student.id);
      studentSummary = JSON.stringify({
        student: student.fullName,
        grade: student.grade,
        grades: sGrades.map((g) => ({
          exam: g.examTitle,
          score: g.score,
          previousScore: g.previousScore,
          max: g.maxScore,
        })),
        attendance: sAtt.map((a) => ({date: a.date, status: a.status})),
      });
    }
  }

  const roleInstructions: Record<UserRole, string> = {
    super_admin:
      'صلاحية المستخدم: مالك المنصة / الإدارة العليا ولديه صلاحية الاطلاع على المؤشرات التنفيذية والمالية.',
    branch_manager:
      'صلاحية المستخدم: مدير مدرسة/فرع مقيد بنطاق مدرسته فقط.',
    teacher:
      'صلاحية المستخدم: معلم مقيد بالمناهج والدرجات وطرق التدريس لطلابه فقط.',
    accountant:
      'صلاحية المستخدم: محاسب مالي مقيد بالرسوم والمصروفات والمحفظة ومستحقات الكادر.',
    parent:
      'صلاحية المستخدم: ولي أمر، التزم بالإجابة حول شؤون الطالب الدراسي فقط دون كشف رواتب الموظفين أو أسرار مالية عامة أو بيانات مدارس أخرى.',
    student:
      'صلاحية المستخدم: طالب، شجعه وأجبه بأسلوب تعليمي واضح يركز على دروسه وواجباته فقط.',
  };

  const agentPrompt = params.agentRole ? AGENT_PERSONA_INSTRUCTIONS[params.agentRole] : '';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `السؤال: ${params.question}\n\nملخص بيانات النطاق المصرح به:\n${context}${
      studentSummary ? `\n\nبيانات الطالب المحدد:\n${studentSummary}` : ''
    }`,
    config: {
      systemInstruction: `أنت أحد أعضاء فريق الكادر الذكي في منصة SMART SCHOOL AI (${db.companyName}). ${agentPrompt} ${roleInstructions[params.role]}
قواعد إلزامية:
1) أجب باللغة العربية الفصحى الواضحة والعملية وبشكل منظم.
2) التزم بصلاحيات الدور ونطاق المدرسة المحدد فقط، ولا تعتمد أي درجات نهائية أو تصدر قراراً تأديبياً وحدك.
3) إذا كان الطلب يتطلب موافقة إدارية بشرية أو المعلومة غير متوفرة في البيانات المتاحة، اذكر ذلك بوضوح واقترح التحويل لموظف بشري مختص.`,
    },
  });

  return (response.text ?? '').trim() || 'تعذر توليد إجابة في الوقت الحالي.';
}

export async function analyzeStudentPerformance(
  db: SchoolDatabase,
  studentId: string,
): Promise<string> {
  const ai = getAiClient();
  const student = db.students.find((s) => s.id === studentId);
  if (!student) {
    throw new Error('الطالب غير موجود.');
  }
  const courseMap = new Map(db.courses.map((c) => [c.id, c.title]));
  const grades = db.grades
    .filter((g) => g.studentId === studentId)
    .map((g) => ({
      course: courseMap.get(g.courseId) ?? g.courseId,
      exam: g.examTitle,
      score: g.score,
      previousScore: g.previousScore ?? null,
      maxScore: g.maxScore,
      remarks: g.remarks,
    }));
  const attendance = db.attendance
    .filter((a) => a.studentId === studentId)
    .map((a) => ({date: a.date, status: a.status, note: a.note}));
  const behavior = db.behaviorRecords
    .filter((b) => b.studentId === studentId)
    .map((b) => ({
      type: b.type,
      points: b.points,
      category: b.category,
      description: b.description,
    }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `حلل تطور مستوى الطالب التالي بمقارنة درجاته السابقة والحالية واكتشاف احتمال التراجع واقترح برنامج تقوية فردي وتقريراً موجزاً لولي الأمر:\n${JSON.stringify(
      {
        name: student.fullName,
        grade: student.grade,
        grades,
        attendance,
        behavior,
      },
    )}`,
    config: {
      systemInstruction:
        'أنت نظام التقييم الذكي في SMART SCHOOL AI. قدّم تقريراً باللغة العربية يشمل: 1) مقارنة المستوى السابق والحالي، 2) نقاط القوة والضعف في كل مادة، 3) تنبيه مبكر إن وُجد احتمال تراجع، 4) برنامج تقوية فردي ورسالة واضحة لولي الأمر.',
    },
  });

  return (response.text ?? '').trim() || 'تعذر تحليل أداء الطالب.';
}

export async function generateExamQuestions(params: {
  topic: string;
  grade: string;
  count: number;
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';
  sourceText?: string;
  questionTypes?: string[];
}): Promise<ExamQuestion[]> {
  const ai = getAiClient();
  const safeCount = Math.min(12, Math.max(2, params.count));
  const diffLabel =
    params.difficulty === 'easy'
      ? 'سهل'
      : params.difficulty === 'hard'
        ? 'صعب'
        : params.difficulty === 'medium'
          ? 'متوسط'
          : 'متدرج (سهل ومتوسط وصعب)';
  const typesLabel =
    Array.isArray(params.questionTypes) && params.questionTypes.length > 0
      ? params.questionTypes.join(', ')
      : 'mcq, true_false, fill_blank, definition, essay, math';

  const sourceSection = params.sourceText?.trim()
    ? `\n\nاعتمد حصرياً على النص التعليمي التالي المستخرج من ملف الدرس:\n${params.sourceText.trim().slice(0, 6000)}`
    : '';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `أنشئ ${safeCount} أسئلة امتحان باللغة العربية لموضوع: "${params.topic}" للصف "${params.grade}" بمستوى صعوبة: ${diffLabel}.
استخدم تنويعاً من الأنواع المطلوبة (${typesLabel}) مع كتابة الإجابة النموذجية وتوزيع الدرجات المقترح لكل سؤال.${sourceSection}`,
    config: {
      systemInstruction:
        'أنت خبير مناهج واختبارات في SMART SCHOOL AI. أرجع JSON فقط مطابقاً للمخطط المطلوب مع تحديد رقم الإجابة الصحيحة للأسئلة الموضوعية وكتابة modelAnswer واضح لكل سؤال.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: {
              type: Type.STRING,
              description:
                'One of: mcq, true_false, fill_blank, definition, essay, math',
            },
            difficulty: {
              type: Type.STRING,
              description: 'One of: easy, medium, hard',
            },
            prompt: {
              type: Type.STRING,
              description: 'The question text in Arabic',
            },
            options: {
              type: Type.ARRAY,
              items: {type: Type.STRING},
              description:
                '4 options for mcq, 2 options ["صحيح", "خطأ"] for true_false, or [] for open-ended types',
            },
            correctIndex: {
              type: Type.INTEGER,
              description: '0-based index of the correct option for mcq/true_false',
            },
            modelAnswer: {
              type: Type.STRING,
              description: 'Suggested model answer for teacher grading and review',
            },
            points: {
              type: Type.INTEGER,
              description: 'Suggested points for this question, e.g. 5 or 10',
            },
          },
        },
      },
    },
  });

  const raw = (response.text ?? '[]').trim();
  const parsed = JSON.parse(raw) as Array<{
    type?: string;
    difficulty?: string;
    prompt?: string;
    options?: string[];
    correctIndex?: number;
    modelAnswer?: string;
    points?: number;
  }>;

  const validTypes: QuestionType[] = [
    'mcq',
    'true_false',
    'fill_blank',
    'definition',
    'essay',
    'math',
  ];

  return parsed.map((q, idx) => {
    const qType: QuestionType = validTypes.includes(q.type as QuestionType)
      ? (q.type as QuestionType)
      : 'mcq';
    const isObjective = qType === 'mcq' || qType === 'true_false';
    const opts =
      qType === 'true_false'
        ? Array.isArray(q.options) && q.options.length >= 2
          ? q.options.slice(0, 2).map(String)
          : ['صحيح', 'خطأ']
        : qType === 'mcq'
          ? Array.isArray(q.options) && q.options.length >= 2
            ? q.options.map(String)
            : ['الخيار أ', 'الخيار ب', 'الخيار ج', 'الخيار د']
          : [];
    return {
      id: `ai-q-${Date.now().toString(36)}-${idx}`,
      type: qType,
      difficulty:
        q.difficulty === 'easy' || q.difficulty === 'hard' ? q.difficulty : 'medium',
      prompt: String(q.prompt ?? '').trim(),
      options: opts,
      correctIndex: isObjective && Number.isFinite(q.correctIndex) ? Number(q.correctIndex) : 0,
      modelAnswer: String(q.modelAnswer ?? '').trim(),
      points: Math.max(2, Number(q.points) || 5),
      approvedByTeacher: false,
    };
  });
}

export async function summarizeExecutiveReport(
  db: SchoolDatabase,
  branchId: string,
): Promise<string> {
  const ai = getAiClient();
  const context = buildCompactContext(db, branchId);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `لخّص تقرير الإدارة التنفيذية التالي باللغة العربية مع 3 إجراءات إدارية مقترحة بناءً على البيانات:\n${context}`,
    config: {
      systemInstruction:
        'أنت محلل بيانات قيادي لمديري المدارس. قدّم ملخصاً تنفيذياً موجزاً ومباشراً في نقاط واضحة.',
    },
  });

  return (response.text ?? '').trim() || 'تعذر تلخيص التقرير.';
}

export async function curriculumTutorReply(
  db: SchoolDatabase,
  params: {
    lessonId: string;
    studentId?: string;
    question: string;
    level: 'simple' | 'standard' | 'advanced';
    language: 'ar' | 'en';
    mode: 'explain' | 'mindmap' | 'practice';
  },
): Promise<string> {
  const ai = getAiClient();
  const lesson = db.curriculumLessons.find((l) => l.id === params.lessonId);
  if (!lesson) {
    throw new Error('لم يتم العثور على الدرس المعتمد المحدد.');
  }

  const levelInstruction =
    params.level === 'simple'
      ? 'اشرح بأسلوب مبسط جداً مع أمثلة حياتية سهلة الفهم.'
      : params.level === 'advanced'
        ? 'اشرح بعمق علمي وتفصيل تحليلي متقدم.'
        : 'اشرح بمستوى دراسي متوازن ومباشر.';

  const modeInstruction =
    params.mode === 'mindmap'
      ? 'حوّل محتوى الدرس المعتمد إلى ملخص منظم وخريطة ذهنية نصية متفرعة توضح المفاهيم والعلاقات والموضوعات التي تستحق المراجعة.'
      : params.mode === 'practice'
        ? 'أنشئ 3 تدريبات تفاعلية مع الإجابات النموذجية من محتوى الدرس المعتمد فقط، وحدد النقاط التي يراجعها الطالب.'
        : 'أجب عن سؤال الطالب بدقة اعتماداً على محتوى الدرس المعتمد.';

  const langInstruction =
    params.language === 'en'
      ? 'Respond clearly in English (you may include key Arabic curriculum terms in parentheses if helpful).'
      : 'أجب باللغة العربية الفصحى الواضحة.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `عنوان الدرس المعتمد: ${lesson.title} (${lesson.grade})\nالمعتمد بواسطة: ${lesson.approvedBy}\n\nالنص التعليمي المعتمد:\n${lesson.content}\n\nطلب الطالب:\n${params.question}`,
    config: {
      systemInstruction: `أنت المدرس الخصوصي الذكي في منصة SMART SCHOOL AI. قاعدة إلزامية صارمة: اعتمد حصرياً على النص التعليمي المعتمد أعلاه فقط، ولا تقدم أي معلومات أو إجابات عشوائية من خارج المنهج المعتمد باعتبارها جزءاً من الدرس؛ وإذا كان سؤال الطالب خارج النص المعتمد فأبلغه بوضوح أن المعلومة غير واردة في الدرس المعتمد واقترح عليه مراجعة المعلم. ${levelInstruction} ${modeInstruction} ${langInstruction}`,
    },
  });

  return (response.text ?? '').trim() || 'تعذر توليد رد المدرس الخصوصي.';
}

export async function studioTransformLesson(params: {
  title: string;
  sourceText: string;
}): Promise<{
  slides: StudioSlide[];
  audioSummaryScript: string;
  questions: ExamQuestion[];
}> {
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `حوّل نص الدرس التالي إلى: 1) عرض تقديمي من 4 شرائح منظمة، 2) نص ملخص صوتي موجز يلقيه المعلم، 3) 3 أسئلة اختبار موضوعية من نفس المحتوى.\n\nعنوان الدرس: ${params.title}\nالنص:\n${params.sourceText}`,
    config: {
      systemInstruction:
        'أنت مساعد إنتاج محتوى تعليمي رقمي باللغة العربية. التزم بالمحتوى المرفق فقط وأرجع JSON مطابقاً للمخطط.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: {type: Type.STRING},
                bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
              },
            },
          },
          audioSummaryScript: {type: Type.STRING},
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {type: Type.STRING},
                prompt: {type: Type.STRING},
                options: {type: Type.ARRAY, items: {type: Type.STRING}},
                correctIndex: {type: Type.INTEGER},
                points: {type: Type.INTEGER},
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    slides?: StudioSlide[];
    audioSummaryScript?: string;
    questions?: Array<{
      type?: string;
      prompt?: string;
      options?: string[];
      correctIndex?: number;
      points?: number;
    }>;
  };

  return {
    slides: Array.isArray(parsed.slides) ? parsed.slides : [],
    audioSummaryScript: String(parsed.audioSummaryScript ?? '').trim(),
    questions: (Array.isArray(parsed.questions) ? parsed.questions : []).map((q, idx) => ({
      id: `st-q-${Date.now().toString(36)}-${idx}`,
      type: q.type === 'true_false' ? 'true_false' : 'mcq',
      prompt: String(q.prompt ?? ''),
      options: Array.isArray(q.options) && q.options.length >= 2 ? q.options : ['صحيح', 'خطأ'],
      correctIndex: Number(q.correctIndex) || 0,
      points: Math.max(5, Number(q.points) || 10),
    })),
  };
}

export async function extractRegistryRecordsWithAi(params: {
  sourceType: 'excel_csv' | 'pdf_text' | 'ocr_image';
  entityType: 'student' | 'teacher';
  rawText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  existingNames: string[];
  existingCodes: string[];
}): Promise<{summary: string; rows: BulkImportExtractedRow[]}> {
  const ai = getAiClient();
  const targetLabel = params.entityType === 'teacher' ? 'الكادر التعليمي والإداري' : 'الطلاب';
  const promptText = `استخرج بيانات ${targetLabel} بدقة من المدخل التالي دون تنفيذ أي حفظ تلقائي.
قارن الأسماء والرموز المستخرجة مع القائمة الحالية لاكتشاف التكرارات المحتملة:
الأسماء الحالية: ${params.existingNames.slice(0, 60).join(' | ')}
الأكواد الحالية: ${params.existingCodes.slice(0, 60).join(' | ')}

النص المرفق (إن وجد):
${(params.rawText ?? '').slice(0, 8000)}

لكل سجل مستخرج، صنّف statusFlag إلى واحد من:
- "ready" إذا كان السجل مكتملاً وجاهزاً للمراجعة
- "duplicate" إذا تطابق مع اسم أو رمز حالي
- "spelling_fix" إذا احتوى على خطأ إملائي واضح أو تنسيق يحتاج تصحيحاً
- "error" إذا نقصت بيانات أساسية (مثل الاسم أو الصف/القسم)
واكتب ملاحظة واضحة في suggestionNote.`;

  const parts: Array<{text: string} | {inlineData: {mimeType: string; data: string}}> = [
    {text: promptText},
  ];
  if (params.imageBase64) {
    const cleanBase64 = params.imageBase64.includes(',')
      ? params.imageBase64.split(',')[1]
      : params.imageBase64;
    parts.push({
      inlineData: {
        mimeType: params.imageMimeType || 'image/png',
        data: cleanBase64,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: parts,
    config: {
      systemInstruction:
        'أنت نظام استخراج ومراجعة ذكي للسجل المدرسي في SMART SCHOOL AI. وظيفتك الاستخراج واكتشاف التكرار واقتراح التصحيح الإملائي فقط للعرض على المسؤول قبل الاعتماد. أرجع JSON فقط مطابقاً للمخطط.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {type: Type.STRING},
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                fullName: {type: Type.STRING},
                codeOrPhone: {type: Type.STRING},
                gradeOrDepartment: {type: Type.STRING},
                guardianOrSubject: {type: Type.STRING},
                statusFlag: {type: Type.STRING},
                suggestionNote: {type: Type.STRING},
              },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    summary?: string;
    rows?: Array<{
      fullName?: string;
      codeOrPhone?: string;
      gradeOrDepartment?: string;
      guardianOrSubject?: string;
      statusFlag?: string;
      suggestionNote?: string;
    }>;
  };

  const validFlags = new Set(['ready', 'duplicate', 'spelling_fix', 'error']);
  const rows: BulkImportExtractedRow[] = (Array.isArray(parsed.rows) ? parsed.rows : []).map(
    (r, idx) => ({
      rowIndex: idx + 1,
      fullName: String(r.fullName ?? '').trim() || 'اسم غير مكتمل',
      codeOrPhone: String(r.codeOrPhone ?? '').trim() || '—',
      gradeOrDepartment: String(r.gradeOrDepartment ?? '').trim() || 'غير محدد',
      guardianOrSubject: String(r.guardianOrSubject ?? '').trim() || '—',
      statusFlag: validFlags.has(String(r.statusFlag))
        ? (r.statusFlag as BulkImportExtractedRow['statusFlag'])
        : 'ready',
      suggestionNote: String(r.suggestionNote ?? '').trim() || 'جاهز للمراجعة والاعتماد',
    }),
  );

  return {
    summary:
      String(parsed.summary ?? '').trim() ||
      `تم استخراج ${rows.length} سجلاً وإعدادها للمراجعة البشرية قبل الحفظ.`,
    rows,
  };
}


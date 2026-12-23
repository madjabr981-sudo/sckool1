import {
  Archive,
  ArrowLeftRight,
  Bot,
  Building2,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FilePlus2,
  FolderOpen,
  GraduationCap,
  History,
  Lock,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  api,
  ARCHIVE_CATEGORY_LABEL,
  CHANGE_CATEGORY_LABEL,
  DOC_TYPE_LABEL,
  downloadCsv,
  formatCurrency,
  PROMOTION_BATCH_STATUS_LABEL,
  PROMOTION_OUTCOME_LABEL,
  TRANSFER_STATUS_LABEL,
  USER_ROLE_LABEL,
} from '../lib/api.ts';
import type {
  ArchiveCategory,
  BulkImportJob,
  ChangeRequestCategory,
  PromotionScopeType,
  RegistryDocType,
  SchoolDatabase,
  UserRole,
} from '../types.ts';

interface SmartRegistryViewProps {
  data: SchoolDatabase;
  selectedBranchId: string;
  activeRole: UserRole;
  onRefreshData: () => Promise<void>;
}

type RegistryTab = 'registry' | 'promotion' | 'protection' | 'smart_import' | 'acceptance';
type EntitySubView = 'students' | 'teachers' | 'branches';

export function SmartRegistryView({
  data,
  selectedBranchId,
  activeRole,
  onRefreshData,
}: SmartRegistryViewProps) {
  const [activeTab, setActiveTab] = useState<RegistryTab>('registry');
  const [entityView, setEntityView] = useState<EntitySubView>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(data.students[0]?.id ?? '');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(data.teachers[0]?.id ?? '');
  const [selectedBranchDossierId, setSelectedBranchDossierId] = useState<string>(
    data.branches[0]?.id ?? '',
  );

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  // Document Upload Form
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<RegistryDocType>('id_card');
  const [docFileName, setDocFileName] = useState('');
  const [docDataUrl, setDocDataUrl] = useState('');

  // Protected Edit Change Request Form
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editFieldCategory, setEditFieldCategory] =
    useState<ChangeRequestCategory>('basic_info');
  const [editNewPhone, setEditNewPhone] = useState('');
  const [editNewSection, setEditNewSection] = useState('');
  const [editNewGrade, setEditNewGrade] = useState('');
  const [editReason, setEditReason] = useState('');

  // Archive Modal Form
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveCat, setArchiveCat] = useState<ArchiveCategory>('withdrawn_student');
  const [archiveReason, setArchiveReason] = useState('');

  // Cross-School Transfer Form
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTargetBranch, setTransferTargetBranch] = useState(
    data.branches[1]?.id ?? data.branches[0]?.id ?? '',
  );
  const [transferTargetGrade, setTransferTargetGrade] = useState('');
  const [transferReason, setTransferReason] = useState('');

  // Promotion Builder Form
  const defaultBranchId =
    selectedBranchId === 'all' ? (data.branches[0]?.id ?? 'br-1') : selectedBranchId;
  const [promoBranchId, setPromoBranchId] = useState(defaultBranchId);
  const [sourceYear, setSourceYear] = useState(data.academicYear || '2026 - 2027');
  const [targetYear, setTargetYear] = useState('2027 - 2028');
  const [promoScope, setPromoScope] = useState<PromotionScopeType>('all_passed');
  const [promoGradeFilter, setPromoGradeFilter] = useState('');
  const [promoSectionFilter, setPromoSectionFilter] = useState('شعبة أ');
  const [promoSingleStudentId, setPromoSingleStudentId] = useState(data.students[0]?.id ?? '');
  const [activeBatchId, setActiveBatchId] = useState(data.promotionBatches?.[0]?.id ?? '');
  const [exceptionStudentDecisionId, setExceptionStudentDecisionId] = useState('');
  const [exceptionReason, setExceptionReason] = useState('');

  // Smart Extract / Bulk Import State
  const [impBranchId, setImpBranchId] = useState(defaultBranchId);
  const [impSourceType, setImpSourceType] = useState<BulkImportJob['sourceType']>('excel_csv');
  const [impEntityType, setImpEntityType] = useState<BulkImportJob['entityType']>('student');
  const [impFileName, setImpFileName] = useState('records-import.csv');
  const [impRawText, setImpRawText] = useState('');
  const [impImageBase64, setImpImageBase64] = useState('');
  const [impImageMime, setImpImageMime] = useState('image/png');
  const [impSummary, setImpSummary] = useState('');

  const scopedBranches = useMemo(
    () =>
      selectedBranchId === 'all'
        ? data.branches
        : data.branches.filter((b) => b.id === selectedBranchId),
    [data.branches, selectedBranchId],
  );

  const scopedStudents = useMemo(
    () =>
      (selectedBranchId === 'all'
        ? data.students
        : data.students.filter((s) => s.branchId === selectedBranchId)
      ).filter((s) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          (s.nationalPlatformId ?? '').toLowerCase().includes(q) ||
          s.grade.toLowerCase().includes(q)
        );
      }),
    [data.students, selectedBranchId, searchQuery],
  );

  const scopedTeachers = useMemo(
    () =>
      (selectedBranchId === 'all'
        ? data.teachers
        : data.teachers.filter((t) => t.branchId === selectedBranchId)
      ).filter((t) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          t.fullName.toLowerCase().includes(q) ||
          t.employeeCode.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q)
        );
      }),
    [data.teachers, selectedBranchId, searchQuery],
  );

  const activeStudent =
    scopedStudents.find((s) => s.id === selectedStudentId) ?? scopedStudents[0] ?? null;
  const activeTeacher =
    scopedTeachers.find((t) => t.id === selectedTeacherId) ?? scopedTeachers[0] ?? null;
  const activeBranchDossier =
    scopedBranches.find((b) => b.id === selectedBranchDossierId) ?? scopedBranches[0] ?? null;

  const branchNameMap = useMemo(
    () => new Map(data.branches.map((b) => [b.id, b.name])),
    [data.branches],
  );

  const promotionBatches = useMemo(
    () =>
      (data.promotionBatches ?? []).filter(
        (b) => selectedBranchId === 'all' || b.branchId === selectedBranchId,
      ),
    [data.promotionBatches, selectedBranchId],
  );

  const currentBatch =
    promotionBatches.find((b) => b.id === activeBatchId) ?? promotionBatches[0] ?? null;

  const currentBatchDecisions = useMemo(
    () =>
      currentBatch
        ? (data.promotionDecisions ?? []).filter((d) => d.batchId === currentBatch.id)
        : [],
    [data.promotionDecisions, currentBatch],
  );

  const pendingChangeRequests = useMemo(
    () => (data.changeRequests ?? []).filter((c) => c.status === 'pending'),
    [data.changeRequests],
  );

  const hideFinancialSalary =
    activeRole === 'teacher' || activeRole === 'parent' || activeRole === 'student';

  function notify(type: 'ok' | 'err', text: string) {
    setFeedback({type, text});
  }

  function handleFileRead(file: File | undefined, mode: 'doc' | 'ocr') {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      if (mode === 'doc') {
        setDocFileName(file.name);
        setDocDataUrl(result);
        if (!docTitle) setDocTitle(file.name.replace(/\.[^.]+$/, ''));
      } else {
        setImpFileName(file.name);
        setImpImageBase64(result);
        setImpImageMime(file.type || 'image/png');
        setImpSourceType('ocr_image');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleUploadDocument(ownerType: 'student' | 'teacher' | 'branch', ownerId: string) {
    if (!docTitle.trim()) {
      notify('err', 'يرجى كتابة عنوان الوثيقة قبل الحفظ.');
      return;
    }
    setBusy(true);
    try {
      await api.uploadRegistryDocument({
        ownerType,
        ownerId,
        title: docTitle.trim(),
        docType,
        fileName: docFileName || undefined,
        dataUrl: docDataUrl || undefined,
        uploadedBy: USER_ROLE_LABEL[activeRole],
      });
      setDocTitle('');
      setDocFileName('');
      setDocDataUrl('');
      await onRefreshData();
      notify('ok', 'تم إرفاق الوثيقة وتحديث سجل النسخ الموثق بنجاح.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر رفع الوثيقة.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitChangeRequest() {
    if (!editReason.trim()) {
      notify('err', 'يلزم توثيق سبب التعديل قبل الإرسال للاعتماد.');
      return;
    }
    setBusy(true);
    try {
      if (entityView === 'students' && activeStudent) {
        const oldValues: Record<string, unknown> = {};
        const newValues: Record<string, unknown> = {};
        if (editNewPhone.trim() && editNewPhone.trim() !== activeStudent.guardianPhone) {
          oldValues.guardianPhone = activeStudent.guardianPhone;
          newValues.guardianPhone = editNewPhone.trim();
        }
        if (editNewSection.trim() && editNewSection.trim() !== (activeStudent.section ?? '')) {
          oldValues.section = activeStudent.section ?? 'شعبة أ';
          newValues.section = editNewSection.trim();
        }
        if (editNewGrade.trim() && editNewGrade.trim() !== activeStudent.grade) {
          oldValues.grade = activeStudent.grade;
          newValues.grade = editNewGrade.trim();
        }
        if (Object.keys(newValues).length === 0) {
          notify('err', 'لم تقم بتغيير أي حقل لإرسال طلب التعديل.');
          setBusy(false);
          return;
        }
        await api.createChangeRequest({
          branchId: activeStudent.branchId,
          entityType: 'student',
          entityId: activeStudent.id,
          entityLabel: activeStudent.fullName,
          category: editFieldCategory,
          requestedBy: USER_ROLE_LABEL[activeRole],
          reason: editReason.trim(),
          oldValues,
          newValues,
          source: 'manual',
        });
      } else if (entityView === 'teachers' && activeTeacher) {
        await api.createChangeRequest({
          branchId: activeTeacher.branchId,
          entityType: 'teacher',
          entityId: activeTeacher.id,
          entityLabel: activeTeacher.fullName,
          category: 'basic_info',
          requestedBy: USER_ROLE_LABEL[activeRole],
          reason: editReason.trim(),
          oldValues: {phone: activeTeacher.phone, qualifications: activeTeacher.qualifications},
          newValues: {
            phone: editNewPhone.trim() || activeTeacher.phone,
            qualifications: editNewSection.trim() || activeTeacher.qualifications,
          },
          source: 'manual',
        });
      }
      setEditModalOpen(false);
      setEditReason('');
      await onRefreshData();
      notify(
        'ok',
        'تم تسجيل طلب التعديل المحمي في قائمة الموافقات دون تعديل السجل الفعلي حتى الاعتماد.',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر إرسال طلب التعديل.');
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveEntity(entityType: 'student' | 'teacher', entityId: string) {
    if (!archiveReason.trim()) {
      notify('err', 'يرجى كتابة سبب الأرشفة الرسمي.');
      return;
    }
    setBusy(true);
    try {
      await api.archiveRecord({
        entityType,
        entityId,
        archiveCategory: entityType === 'teacher' ? 'resigned_staff' : archiveCat,
        reason: archiveReason.trim(),
        archivedBy: USER_ROLE_LABEL[activeRole],
      });
      setArchiveOpen(false);
      setArchiveReason('');
      await onRefreshData();
      notify('ok', 'تمت أرشفة السجل بأمان مع حفظ كامل التاريخ الأكاديمي والوثائق.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تم إيقاف الأرشفة لوجود متعلقات.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTransfer() {
    if (!activeStudent || !transferTargetBranch || !transferReason.trim()) {
      notify('err', 'يرجى تحديد المدرسة المستقبلة وسبب النقل.');
      return;
    }
    setBusy(true);
    try {
      await api.createTransferRequest({
        studentIdOrNationalId: activeStudent.nationalPlatformId ?? activeStudent.id,
        toBranchId: transferTargetBranch,
        targetGrade: transferTargetGrade.trim() || activeStudent.grade,
        reason: transferReason.trim(),
        requestedBy: USER_ROLE_LABEL[activeRole],
      });
      setTransferOpen(false);
      setTransferReason('');
      await onRefreshData();
      notify(
        'ok',
        'تم فتح طلب نقل رسمي عبر الرقم الوطني الموحد. تبقى ملفات الطالب معزولة عن المدرسة المستقبلة حتى إتمام الموافقات.',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر فتح طلب النقل.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePreviewPromotion() {
    setBusy(true);
    try {
      const res = await api.previewPromotionBatch({
        branchId: promoBranchId,
        sourceYear,
        targetYear,
        scope: promoScope,
        gradeFilter: promoGradeFilter || undefined,
        sectionFilter: promoSectionFilter || undefined,
        studentId: promoScope === 'single' ? promoSingleStudentId : undefined,
      });
      setActiveBatchId(res.batch.id);
      await onRefreshData();
      notify('ok', `تم إنشاء معاينة دفعة الترفيع (${res.decisions.length} طالب) للمراجعة والاعتماد.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر إنشاء معاينة الترفيع.');
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveBatch(batchId: string) {
    setBusy(true);
    try {
      await api.approvePromotionBatch(batchId, USER_ROLE_LABEL[activeRole]);
      await onRefreshData();
      notify('ok', 'تم اعتماد دفعة الترفيع نهائياً وتحديث تسجيلات السنة الجديدة وإشعار أولياء الأمور.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر اعتماد الدفعة.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRollbackBatch(batchId: string) {
    setBusy(true);
    try {
      await api.rollbackPromotionBatch(batchId);
      await onRefreshData();
      notify('ok', 'تم إلغاء مسودة الترفيع قبل الاعتماد النهائي.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر التراجع عن الدفعة.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSecondRoundPass(batchId: string, decisionId: string) {
    setBusy(true);
    try {
      await api.updatePromotionDecision(batchId, {
        decisionId,
        action: 'promote',
        markSecondRoundPassed: true,
        reason: 'اعتماد نجاح الدور الثاني / استكمال الدرجة من اللجنة',
      });
      await onRefreshData();
      notify('ok', 'تم استكمال نتيجة الطالب وتأهيله للترفيع.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر تحديث القرار.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExceptionPromote(batchId: string) {
    if (!exceptionStudentDecisionId || !exceptionReason.trim()) {
      notify('err', 'يرجى كتابة سبب الاستثناء الإداري الموثق.');
      return;
    }
    setBusy(true);
    try {
      await api.updatePromotionDecision(batchId, {
        decisionId: exceptionStudentDecisionId,
        action: 'exception_promote',
        reason: `استثناء إداري موثق: ${exceptionReason.trim()}`,
      });
      setExceptionStudentDecisionId('');
      setExceptionReason('');
      await onRefreshData();
      notify('ok', 'تم تسجيل قرار الاستثناء الإداري الموثق بالسبب.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر تسجيل الاستثناء.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecideChangeRequest(id: string, decision: 'approved' | 'rejected') {
    setBusy(true);
    try {
      await api.decideChangeRequest(id, {
        decision,
        decidedBy: USER_ROLE_LABEL[activeRole],
      });
      await onRefreshData();
      notify(
        'ok',
        decision === 'approved'
          ? 'تم اعتماد التعديل وتحديث السجل مع حفظ النسخة السابقة في RegistryVersions.'
          : 'تم رفض طلب التعديل وتوثيق القرار.',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر البت في الطلب.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRestoreArchive(id: string) {
    setBusy(true);
    try {
      await api.restoreArchivedRecord(id, `استعادة عبر ${USER_ROLE_LABEL[activeRole]}`);
      await onRefreshData();
      notify('ok', 'تمت استعادة السجل المؤرشف بنجاح.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر استعادة السجل.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecideTransfer(id: string, decision: 'approved' | 'rejected') {
    setBusy(true);
    try {
      await api.decideTransferRequest(id, {decision, actorName: USER_ROLE_LABEL[activeRole]});
      await onRefreshData();
      notify('ok', 'تم تحديث مسار طلب النقل الرسمي.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر تنفيذ إجراء النقل.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunSmartExtract() {
    setBusy(true);
    setImpSummary('');
    try {
      const res = await api.smartExtractRegistry({
        branchId: impBranchId,
        sourceType: impSourceType,
        entityType: impEntityType,
        fileName: impFileName,
        rawText: impRawText,
        imageBase64: impImageBase64 || undefined,
        imageMimeType: impImageMime || undefined,
      });
      setImpSummary(res.summary);
      await onRefreshData();
      notify(
        'ok',
        'تم التحليل وتجهيز الدفعة للمراجعة البشرية (لم يتم حفظ أي سجل تلقائياً قبل موافقتك).',
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر استخراج السجلات.');
    } finally {
      setBusy(false);
    }
  }

  function load1200CsvStressSample() {
    const existingDup = data.students[0]?.fullName ?? 'يوسف فهد العلي';
    const lines: string[] = [];
    for (let i = 1; i <= 1200; i++) {
      if (i === 5) {
        lines.push(`${existingDup},0509988771,الثاني الثانوي,فهد العلي`);
      } else if (i === 12) {
        lines.push(`سجل   ناقص الترتيب,0501234567,,ولي أمر`);
      } else {
        lines.push(
          `طالب استيراد ذكي رقم ${i},050${String(1000000 + i).slice(0, 7)},الأول الثانوي,ولي أمر ${i}`,
        );
      }
    }
    setImpSourceType('excel_csv');
    setImpEntityType('student');
    setImpFileName('bulk-1200-students.csv');
    setImpRawText(lines.join('\n'));
    setImpImageBase64('');
  }

  async function handleCommitImport(jobId: string) {
    setBusy(true);
    try {
      const res = await api.commitBulkImportJob(jobId);
      await onRefreshData();
      notify('ok', `تم اعتماد وحفظ ${res.insertedCount} سجل صالح وتجاوز السجلات المكررة والناقصة.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر اعتماد الاستيراد.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunAcceptanceTests() {
    setBusy(true);
    try {
      const rep = await api.runAcceptanceTests();
      await onRefreshData();
      notify(
        rep.passed ? 'ok' : 'err',
        `اكتمل الفحص الإلزامي: ${rep.passedChecks} من ${rep.totalChecks} معيار قبول ناجح.`,
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'تعذر تشغيل اختبارات القبول.');
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{key: RegistryTab; label: string; badge?: number; icon: typeof Database}> = [
    {key: 'registry', label: 'السجل المركزي الشامل', icon: FolderOpen},
    {
      key: 'promotion',
      label: 'الترفيع والانتقال السنوي',
      badge: promotionBatches.filter((b) => b.status === 'pending_approval').length || undefined,
      icon: GraduationCap,
    },
    {
      key: 'protection',
      label: 'حماية السجلات والموافقات والأرشفة',
      badge: pendingChangeRequests.length || undefined,
      icon: Lock,
    },
    {key: 'smart_import', label: 'الاستيراد الذكي والوثائق', icon: Bot},
    {key: 'acceptance', label: 'اختبارات القبول (13)', icon: ShieldCheck},
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">
              السجل المركزي الشامل ونظام الترفيع والانتقال الذكي
            </h1>
            <p className="text-xs text-slate-500">
              ملفات تاريخية كاملة بالرقم الوطني الموحد · حماية السجلات بسلسلة موافقات · أرشفة آمنة
              بدون حذف صامت
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono-nums">
          <span>
            الطلاب: <strong className="text-slate-900">{scopedStudents.length}</strong>
          </span>
          <span className="text-slate-300">·</span>
          <span>
            طلبات التعديل المعلقة:{' '}
            <strong className="text-amber-700">{pendingChangeRequests.length}</strong>
          </span>
          <span className="text-slate-300">·</span>
          <span>
            المؤرشفون:{' '}
            <strong className="text-slate-900">{(data.archivedRecords ?? []).length}</strong>
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-teal-200 bg-teal-50 text-teal-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-500 hover:text-slate-800 whitespace-nowrap"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Navigation Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1.5 print:hidden">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge ? (
                <span
                  className={`font-mono-nums rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {tab.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ================================================================== */}
      {/* TAB 1: CENTRAL COMPREHENSIVE REGISTRY                              */}
      {/* ================================================================== */}
      {activeTab === 'registry' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEntityView('students')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  entityView === 'students'
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                سجل الطلاب الشامل ({scopedStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setEntityView('teachers')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  entityView === 'teachers'
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                سجل الكادر والمدرسين ({scopedTeachers.length})
              </button>
              <button
                type="button"
                onClick={() => setEntityView('branches')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                  entityView === 'branches'
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                سجل المدارس والفروع ({scopedBranches.length})
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، الرمز، أو الرقم الوطني الموحد..."
                className="w-full rounded-md border border-slate-300 bg-slate-50 ps-8 pe-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Two-Pane Directory + Lifetime File Dossier */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* List Pane */}
            <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
                {entityView === 'students'
                  ? 'قائمة ملفات الطلاب'
                  : entityView === 'teachers'
                    ? 'قائمة ملفات الكادر'
                    : 'قائمة المدارس والفروع'}
              </div>
              <ul className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                {entityView === 'students' &&
                  scopedStudents.map((s) => {
                    const selected = activeStudent?.id === s.id;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(s.id)}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-start transition-colors ${
                            selected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {s.photoUrl ? (
                              <img
                                src={s.photoUrl}
                                alt={s.fullName}
                                className="h-9 w-9 shrink-0 rounded-md object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
                                {s.fullName.slice(0, 2)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {s.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono-nums truncate">
                                {s.nationalPlatformId} · {s.grade}
                              </p>
                            </div>
                          </div>
                          {s.archived && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
                              مؤرشف
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}

                {entityView === 'teachers' &&
                  scopedTeachers.map((t) => {
                    const selected = activeTeacher?.id === t.id;
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTeacherId(t.id)}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-start transition-colors ${
                            selected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {t.photoUrl ? (
                              <img
                                src={t.photoUrl}
                                alt={t.fullName}
                                className="h-9 w-9 shrink-0 rounded-md object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
                                {t.fullName.slice(0, 2)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {t.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono-nums truncate">
                                {t.employeeCode} · {t.subject}
                              </p>
                            </div>
                          </div>
                          {t.archived && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
                              مؤرشف
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}

                {entityView === 'branches' &&
                  scopedBranches.map((b) => {
                    const selected = activeBranchDossier?.id === b.id;
                    return (
                      <li key={b.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedBranchDossierId(b.id)}
                          className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-start transition-colors ${
                            selected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{b.name}</p>
                            <p className="text-[11px] text-slate-500 font-mono-nums truncate">
                              {b.schoolCode} · {b.city} · المدير: {b.director}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>

            {/* Dossier Pane */}
            <div className="lg:col-span-8 space-y-4">
              {entityView === 'students' && activeStudent && (
                <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
                  {/* Student Top Identity Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-3.5">
                      {activeStudent.photoUrl ? (
                        <img
                          src={activeStudent.photoUrl}
                          alt={activeStudent.fullName}
                          className="h-16 w-16 rounded-lg object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-slate-100 text-lg font-bold text-slate-700 border border-slate-200">
                          {activeStudent.fullName.slice(0, 2)}
                        </div>
                      )}
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          {activeStudent.fullName}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600 font-mono-nums">
                          الرقم الوطني الموحد:{' '}
                          <strong className="text-blue-800">
                            {activeStudent.nationalPlatformId}
                          </strong>{' '}
                          · الكود: {activeStudent.studentCode} · الميلاد:{' '}
                          {activeStudent.birthDate ?? '2010-05-14'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {branchNameMap.get(activeStudent.branchId)} · {activeStudent.grade} (
                          {activeStudent.section ?? 'شعبة أ'}) · ولي الأمر:{' '}
                          {activeStudent.guardianName} ({activeStudent.guardianPhone})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditNewPhone(activeStudent.guardianPhone);
                          setEditNewSection(activeStudent.section ?? 'شعبة أ');
                          setEditNewGrade(activeStudent.grade);
                          setEditModalOpen((v) => !v);
                          setArchiveOpen(false);
                          setTransferOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Lock className="h-3.5 w-3.5 text-blue-700" />
                        طلب تعديل محمي
                      </button>
                      {(activeRole === 'super_admin' || activeRole === 'branch_manager') && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setTransferTargetGrade(activeStudent.grade);
                              setTransferOpen((v) => !v);
                              setEditModalOpen(false);
                              setArchiveOpen(false);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            طلب نقل رسمي
                          </button>
                          {!activeStudent.archived && (
                            <button
                              type="button"
                              onClick={() => {
                                setArchiveOpen((v) => !v);
                                setEditModalOpen(false);
                                setTransferOpen(false);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              أرشفة آمنة
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Protected Edit Request Form */}
                  {editModalOpen && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                      <p className="text-xs font-bold text-blue-900">
                        تقديم طلب تعديل محمي (يُسجّل القيمة القديمة والجديدة ولا يُنفذ إلا بعد
                        موافقة المدير)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>نوع التعديل</span>
                          <select
                            value={editFieldCategory}
                            onChange={(e) =>
                              setEditFieldCategory(e.target.value as ChangeRequestCategory)
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="basic_info">تعديل بيانات أساسية</option>
                            <option value="stage_grade">تعديل صف أو شعبة</option>
                          </select>
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>هاتف ولي الأمر الجديد</span>
                          <input
                            type="text"
                            value={editNewPhone}
                            onChange={(e) => setEditNewPhone(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-nums"
                          />
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>الشعبة الجديدة</span>
                          <input
                            type="text"
                            value={editNewSection}
                            onChange={(e) => setEditNewSection(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>الصف الدراسي</span>
                          <input
                            type="text"
                            value={editNewGrade}
                            onChange={(e) => setEditNewGrade(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>السبب الموثق للتعديل (إلزامي)</span>
                          <input
                            type="text"
                            value={editReason}
                            onChange={(e) => setEditReason(e.target.value)}
                            placeholder="مثال: تحديث رقم ولي الأمر بناءً على طلب رسمي"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditModalOpen(false)}
                          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSubmitChangeRequest()}
                          className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          إرسال للاعتماد
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Archive Panel */}
                  {archiveOpen && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                      <p className="text-xs font-bold text-amber-900">
                        أرشفة السجل بأمان (يتحقق النظام تلقائياً من خلو الملف من فواتير متأخرة أو كتب
                        غير مرجعة أو أوراق قيد التصحيح)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>فئة الأرشفة</span>
                          <select
                            value={archiveCat}
                            onChange={(e) => setArchiveCat(e.target.value as ArchiveCategory)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            <option value="withdrawn_student">طالب منسحب</option>
                            <option value="graduated_student">طالب متخرج</option>
                          </select>
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>سبب الأرشفة الموثق (إلزامي)</span>
                          <input
                            type="text"
                            value={archiveReason}
                            onChange={(e) => setArchiveReason(e.target.value)}
                            placeholder="مثال: انتقال سكن الأسرة / تخرج نهاية المرحلة"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setArchiveOpen(false)}
                          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleArchiveEntity('student', activeStudent.id)}
                          className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                        >
                          تأكيد الأرشفة الآمنة
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Cross-School Transfer Panel */}
                  {transferOpen && (
                    <div className="rounded-lg border border-blue-200 bg-slate-50 p-4 space-y-3">
                      <p className="text-xs font-bold text-slate-900">
                        نقل رسمي بين المدارس بالرقم الوطني الموحد ({activeStudent.nationalPlatformId}
                        )
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>المدرسة المستقبلة</span>
                          <select
                            value={transferTargetBranch}
                            onChange={(e) => setTransferTargetBranch(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {data.branches
                              .filter((b) => b.id !== activeStudent.branchId)
                              .map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>الصف في المدرسة المستقبلة</span>
                          <input
                            type="text"
                            value={transferTargetGrade}
                            onChange={(e) => setTransferTargetGrade(e.target.value)}
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                        <label className="text-xs text-slate-700 space-y-1">
                          <span>سبب النقل الرسمي</span>
                          <input
                            type="text"
                            value={transferReason}
                            onChange={(e) => setTransferReason(e.target.value)}
                            placeholder="طلب ولي أمر موثق"
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setTransferOpen(false)}
                          className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleCreateTransfer()}
                          className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          إنشاء طلب نقل رسمي
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Lifetime Metrics */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-nums">
                    <div className="rounded-md border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">سجل الدرجات</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {data.grades.filter((g) => g.studentId === activeStudent.id).length} تقييم
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">السنوات المسجلة</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {
                          (data.studentAcademicHistory ?? []).filter(
                            (h) => h.studentId === activeStudent.id,
                          ).length
                        }{' '}
                        سنة سابقة
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">الوثائق والصور</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {
                          (data.registryDocuments ?? []).filter(
                            (d) => d.ownerType === 'student' && d.ownerId === activeStudent.id,
                          ).length
                        }{' '}
                        وثيقة
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 p-3">
                      <p className="text-[11px] text-slate-500">الفواتير / الرسوم</p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {data.invoices.filter((i) => i.studentId === activeStudent.id).length}{' '}
                        فاتورة
                      </p>
                    </div>
                  </div>

                  {/* Academic History Across Years */}
                  <div>
                    <h3 className="mb-2 text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <History className="h-3.5 w-3.5 text-blue-700" />
                      السجل الأكاديمي والتدرج عبر السنوات (محفوظ بالكامل دون مسح)
                    </h3>
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-start text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 font-semibold">السنة الدراسية</th>
                            <th className="px-3 py-2 font-semibold">الصف</th>
                            <th className="px-3 py-2 font-semibold">المعدل</th>
                            <th className="px-3 py-2 font-semibold">النتيجة</th>
                            <th className="px-3 py-2 font-semibold">الملاحظة والاعتماد</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(data.studentAcademicHistory ?? [])
                            .filter((h) => h.studentId === activeStudent.id)
                            .map((h) => (
                              <tr key={h.id}>
                                <td className="px-3 py-2 font-mono-nums">{h.academicYear}</td>
                                <td className="px-3 py-2">{h.grade}</td>
                                <td className="px-3 py-2 font-mono-nums font-bold">
                                  {h.averagePct}%
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${PROMOTION_OUTCOME_LABEL[h.outcome].tone}`}
                                  >
                                    {PROMOTION_OUTCOME_LABEL[h.outcome].label}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-slate-600">
                                  {h.decisionNote} ({h.approvedBy})
                                </td>
                              </tr>
                            ))}
                          {(data.studentAcademicHistory ?? []).filter(
                            (h) => h.studentId === activeStudent.id,
                          ).length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                                لا توجد سنوات سابقة مؤرشفة بعد — سيُضاف سجل هذا العام فور اعتماد
                                الترفيع.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Documents & Photo Uploader */}
                  <div className="space-y-3 border-t border-slate-200 pt-4">
                    <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FilePlus2 className="h-3.5 w-3.5 text-teal-700" />
                      إرفاق وتجديد الوثائق والصورة الشخصية (مع حفظ النسخ السابقة)
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="عنوان الوثيقة أو الصورة..."
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as RegistryDocType)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {(Object.keys(DOC_TYPE_LABEL) as RegistryDocType[]).map((dt) => (
                          <option key={dt} value={dt}>
                            {DOC_TYPE_LABEL[dt]}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5" />
                        <span className="truncate">{docFileName || 'اختيار ملف / صورة'}</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => handleFileRead(e.target.files?.[0], 'doc')}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleUploadDocument('student', activeStudent.id)}
                        className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        حفظ الوثيقة
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(data.registryDocuments ?? [])
                        .filter(
                          (d) => d.ownerType === 'student' && d.ownerId === activeStudent.id,
                        )
                        .map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-slate-800">{doc.title}</p>
                              <p className="text-[11px] text-slate-500 font-mono-nums">
                                {DOC_TYPE_LABEL[doc.docType]} · v{doc.version} · {doc.uploadedAt}
                              </p>
                            </div>
                            <span className="font-mono-nums text-[11px] font-bold text-blue-800">
                              نسخة {doc.version}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {entityView === 'teachers' && activeTeacher && (
                <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                    <div className="flex items-center gap-3.5">
                      {activeTeacher.photoUrl ? (
                        <img
                          src={activeTeacher.photoUrl}
                          alt={activeTeacher.fullName}
                          className="h-16 w-16 rounded-lg object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-slate-100 text-lg font-bold text-slate-700 border border-slate-200">
                          {activeTeacher.fullName.slice(0, 2)}
                        </div>
                      )}
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          {activeTeacher.fullName}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600 font-mono-nums">
                          الرقم الوظيفي: <strong>{activeTeacher.employeeCode}</strong> · القسم:{' '}
                          {activeTeacher.department} · التخصص: {activeTeacher.subject}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          المؤهل: {activeTeacher.qualifications ?? 'بكالوريوس تربوي معتمد'} · نوع
                          العقد: {activeTeacher.contractType ?? 'عقد سنوي'} · الحصص المنفذة:{' '}
                          <span className="font-mono-nums">
                            {activeTeacher.completedLessons ?? 0}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditNewPhone(activeTeacher.phone);
                          setEditNewSection(activeTeacher.qualifications ?? '');
                          setEditModalOpen((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Lock className="h-3.5 w-3.5 text-blue-700" />
                        طلب تعديل موثق
                      </button>
                      {(activeRole === 'super_admin' || activeRole === 'branch_manager') &&
                        !activeTeacher.archived && (
                          <button
                            type="button"
                            onClick={() => setArchiveOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            أرشفة نهاية خدمة
                          </button>
                        )}
                    </div>
                  </div>

                  {!hideFinancialSalary ? (
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 font-mono-nums">
                      المستحق المالي الشهري المسجل:{' '}
                      <strong>
                        {formatCurrency(activeTeacher.monthlySalary, data.settings?.currency ?? 'ر.س')}
                      </strong>{' '}
                      · حالة الاعتماد:{' '}
                      {activeTeacher.payrollApproved ? 'معتمد للصرف' : 'قيد المراجعة'}
                    </div>
                  ) : (
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                      البيانات المالية والرواتب محجوبة تلقائياً وفق صلاحيات الدور النشط (
                      {USER_ROLE_LABEL[activeRole]}).
                    </div>
                  )}

                  {editModalOpen && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                      <p className="text-xs font-bold text-blue-900">تقديم طلب تعديل ملف موظف</p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <input
                          type="text"
                          value={editNewPhone}
                          onChange={(e) => setEditNewPhone(e.target.value)}
                          placeholder="رقم الهاتف الجديد"
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={editNewSection}
                          onChange={(e) => setEditNewSection(e.target.value)}
                          placeholder="المؤهل العلمي المحدث"
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="سبب التعديل الموثق"
                          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => void handleSubmitChangeRequest()}
                          className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          إرسال للاعتماد
                        </button>
                      </div>
                    </div>
                  )}

                  {archiveOpen && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 space-y-3">
                      <p className="text-xs font-bold text-amber-900">
                        أرشفة سجل الموظف مع حفظ كافة العقود والمقررات التاريخية
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={archiveReason}
                          onChange={(e) => setArchiveReason(e.target.value)}
                          placeholder="سبب الأرشفة (مثال: استقالة / انتهاء عقد)..."
                          className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleArchiveEntity('teacher', activeTeacher.id)}
                          className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          تأكيد الأرشفة
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Teacher Documents */}
                  <div className="space-y-2 border-t border-slate-200 pt-4">
                    <h3 className="text-xs font-bold text-slate-800">
                      مستندات الكادر والعقود والشهادات
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="عنوان العقد / الشهادة"
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <select
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as RegistryDocType)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="contract">عقد توظيف</option>
                        <option value="certificate">شهادة مؤهل</option>
                        <option value="photo">صورة شخصية</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleUploadDocument('teacher', activeTeacher.id)}
                        className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        إرفاق وثيقة موظف
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(data.registryDocuments ?? [])
                        .filter(
                          (d) => d.ownerType === 'teacher' && d.ownerId === activeTeacher.id,
                        )
                        .map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                          >
                            <span>{doc.title}</span>
                            <span className="font-mono-nums text-[11px] text-slate-500">
                              v{doc.version} · {doc.uploadedAt}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {entityView === 'branches' && activeBranchDossier && (
                <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                  <div className="border-b border-slate-200 pb-4">
                    <h2 className="text-base font-bold text-slate-900">
                      {activeBranchDossier.name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 font-mono-nums">
                      رمز المدرسة: {activeBranchDossier.schoolCode} · المدينة:{' '}
                      {activeBranchDossier.city} · العنوان: {activeBranchDossier.address ?? '—'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-nums text-xs">
                    <div className="rounded border border-slate-200 p-3">
                      <p className="text-slate-500">المدير المعتمد</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {activeBranchDossier.director}
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 p-3">
                      <p className="text-slate-500">عدد الطلاب / السعة</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {data.students.filter((s) => s.branchId === activeBranchDossier.id).length}{' '}
                        / {activeBranchDossier.capacity}
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 p-3">
                      <p className="text-slate-500">عدد الكادر</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {data.teachers.filter((t) => t.branchId === activeBranchDossier.id).length}
                      </p>
                    </div>
                    <div className="rounded border border-slate-200 p-3">
                      <p className="text-slate-500">انتهاء الترخيص</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {activeBranchDossier.licenseExpiresAt ?? '2027-09-01'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 2: SMART END-OF-YEAR PROMOTION & TRANSITION SYSTEM             */}
      {/* ================================================================== */}
      {activeTab === 'promotion' && (
        <div className="space-y-5">
          {/* Builder Controls */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  إغلاق السنة الدراسية ومعاينة الترفيع التلقائي
                </h2>
                <p className="text-xs text-slate-500">
                  الناجحون يُقترح انتقالهم للمرحلة التالية · الراسبون يبقون في صفهم · النتائج غير
                  المكتملة تبقى قيد المعالجة دون ترفيع
                </p>
              </div>
              {activeRole === 'teacher' && (
                <span className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  وضع المعلم: للمعاينة واقتراح النتائج فقط — الاعتماد النهائي محصور بالمدير
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="text-xs text-slate-700 space-y-1">
                <span>المدرسة</span>
                <select
                  value={promoBranchId}
                  onChange={(e) => setPromoBranchId(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {scopedBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>السنة المنتهية</span>
                <input
                  type="text"
                  value={sourceYear}
                  onChange={(e) => setSourceYear(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs font-mono-nums"
                />
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>السنة الجديدة المستهدفة</span>
                <input
                  type="text"
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs font-mono-nums"
                />
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>نطاق الفرز</span>
                <select
                  value={promoScope}
                  onChange={(e) => setPromoScope(e.target.value as PromotionScopeType)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="all_passed">كافة طلاب المدرسة</option>
                  <option value="grade">صف دراسي محدد</option>
                  <option value="section">شعبة محددة</option>
                  <option value="single">ترفيع طالب واحد يدوياً</option>
                </select>
              </label>

              {promoScope === 'single' ? (
                <label className="text-xs text-slate-700 space-y-1">
                  <span>الطالب</span>
                  <select
                    value={promoSingleStudentId}
                    onChange={(e) => setPromoSingleStudentId(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {scopedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.grade})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="text-xs text-slate-700 space-y-1">
                  <span>تصفية الصف / الشعبة</span>
                  <input
                    type="text"
                    value={promoGradeFilter}
                    onChange={(e) => setPromoGradeFilter(e.target.value)}
                    placeholder="اتركه فارغاً للكل أو اكتب الصف"
                    className="w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </label>
              )}

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePreviewPromotion()}
                  className="w-full rounded bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                >
                  معاينة وفرز الترفيع
                </button>
              </div>
            </div>

            {promoScope === 'section' && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-600">الشعبة:</span>
                <input
                  type="text"
                  value={promoSectionFilter}
                  onChange={(e) => setPromoSectionFilter(e.target.value)}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                />
              </div>
            )}
          </div>

          {/* Existing Batches Bar */}
          {promotionBatches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <span className="text-xs font-semibold text-slate-600">دفعات الترفيع:</span>
              {promotionBatches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBatchId(b.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    currentBatch?.id === b.id
                      ? 'border-blue-700 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {b.scopeLabel} ·{' '}
                  <span className="font-mono-nums">{PROMOTION_BATCH_STATUS_LABEL[b.status]}</span>
                </button>
              ))}
            </div>
          )}

          {currentBatch ? (
            <div className="space-y-4">
              {/* Batch KPI Row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 font-mono-nums">
                <div className="rounded-lg border border-teal-200 bg-white p-4">
                  <p className="text-xs text-slate-500">ناجحون (مؤهلون للانتقال)</p>
                  <p className="mt-1 text-2xl font-bold text-teal-700">
                    {currentBatch.counts.passed}
                  </p>
                </div>
                <div className="rounded-lg border border-rose-200 bg-white p-4">
                  <p className="text-xs text-slate-500">راسبون (بقاء في الصف)</p>
                  <p className="mt-1 text-2xl font-bold text-rose-700">
                    {currentBatch.counts.failed}
                  </p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-white p-4">
                  <p className="text-xs text-slate-500">نتائج غير مكتملة / دور ثاني</p>
                  <p className="mt-1 text-2xl font-bold text-amber-700">
                    {currentBatch.counts.deferred}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">إجمالي طلاب الدفعة</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {currentBatch.counts.total}
                  </p>
                </div>
              </div>

              {/* Batch Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
                <div className="text-xs text-slate-700">
                  <strong>{currentBatch.scopeLabel}</strong>{' '}
                  <span className="font-mono-nums text-slate-500">
                    ({currentBatch.sourceYear} → {currentBatch.targetYear}) · الحالة:{' '}
                    {PROMOTION_BATCH_STATUS_LABEL[currentBatch.status]}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  {(currentBatch.status === 'pending_approval' ||
                    currentBatch.status === 'draft') && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleApproveBatch(currentBatch.id)}
                        className="inline-flex items-center gap-1.5 rounded bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        اعتماد الترفيع النهائي وإشعار الأولياء
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRollbackBatch(currentBatch.id)}
                        className="inline-flex items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        تراجع عن المسودة
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `promotion-report-${currentBatch.id}.csv`,
                        ['الطالب', 'الكود', 'الصف الحالي', 'المعدل', 'الحالة', 'الإجراء', 'الصف المستهدف', 'المبرر'],
                        currentBatchDecisions.map((d) => [
                          d.studentName,
                          d.studentCode,
                          d.currentGrade,
                          `${d.averagePct}%`,
                          PROMOTION_OUTCOME_LABEL[d.academicOutcome].label,
                          d.action,
                          d.nextGrade,
                          d.reason,
                        ]),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    تصدير CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    طباعة التقرير
                  </button>
                </div>
              </div>

              {/* Exception inline box */}
              {exceptionStudentDecisionId && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <span className="text-xs font-bold text-amber-900">
                    توثيق استثناء إداري لترفيع طالب:
                  </span>
                  <input
                    type="text"
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    placeholder="اكتب قرار اللجنة المختصة وسبب الاستثناء الموثق..."
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleExceptionPromote(currentBatch.id)}
                    className="rounded bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    حفظ الاستثناء
                  </button>
                  <button
                    type="button"
                    onClick={() => setExceptionStudentDecisionId('')}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    إلغاء
                  </button>
                </div>
              )}

              {/* Decisions Table */}
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">الطالب</th>
                      <th className="px-4 py-3 font-semibold">الصف الحالي</th>
                      <th className="px-4 py-3 font-semibold">المعدل المعتمد</th>
                      <th className="px-4 py-3 font-semibold">التصنيف</th>
                      <th className="px-4 py-3 font-semibold">الصف المستهدف</th>
                      <th className="px-4 py-3 font-semibold">التفاصيل / الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentBatchDecisions.map((dec) => (
                      <tr key={dec.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{dec.studentName}</p>
                          <p className="text-[11px] text-slate-500 font-mono-nums">
                            {dec.studentCode}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {dec.currentGrade} ({dec.section ?? 'شعبة أ'})
                        </td>
                        <td className="px-4 py-3 font-mono-nums font-bold">{dec.averagePct}%</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${PROMOTION_OUTCOME_LABEL[dec.academicOutcome].tone}`}
                          >
                            {PROMOTION_OUTCOME_LABEL[dec.academicOutcome].label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-blue-900">
                          {dec.action === 'hold'
                            ? 'بانتظار الاستكمال'
                            : dec.action === 'retain'
                              ? `${dec.currentGrade} (إعادة)`
                              : dec.nextGrade}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-slate-600">{dec.reason}</p>
                          {!dec.finalized &&
                            currentBatch.status === 'pending_approval' &&
                            dec.academicOutcome !== 'passed' && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5 print:hidden">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleSecondRoundPass(currentBatch.id, dec.id)
                                  }
                                  className="rounded border border-teal-300 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                                >
                                  اعتماد نجاح دور ثاني
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExceptionStudentDecisionId(dec.id)}
                                  className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                                >
                                  استثناء إداري موثق
                                </button>
                              </div>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              اختر نطاق الدفعة واضغط &quot;معاينة وفرز الترفيع&quot; لاستخراج النتائج وفرز الناجحين
              والراسبين وغير المكتملين قبل الاعتماد.
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 3: TAMPER-PROOF APPROVALS, TRANSFERS, ARCHIVE & IMMUTABLE LOGS */}
      {/* ================================================================== */}
      {activeTab === 'protection' && (
        <div className="space-y-5">
          {/* 1. Change Requests Approval Queue */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-700" />
                طلبات التعديل الحساسة وسير الموافقات (Old Value → New Value)
              </h2>
              <span className="text-xs text-slate-500 font-mono-nums">
                الإجمالي: {(data.changeRequests ?? []).length}
              </span>
            </div>
            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full text-start text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">السجل والفئة</th>
                    <th className="px-3 py-2 font-semibold">القيمة القديمة</th>
                    <th className="px-3 py-2 font-semibold">القيمة الجديدة المقترحة</th>
                    <th className="px-3 py-2 font-semibold">مقدم الطلب والسبب</th>
                    <th className="px-3 py-2 font-semibold">القرار</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.changeRequests ?? []).map((reqItem) => (
                    <tr key={reqItem.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{reqItem.entityLabel}</p>
                        <p className="text-[11px] text-slate-500">
                          {CHANGE_CATEGORY_LABEL[reqItem.category]} ·{' '}
                          {reqItem.source === 'ai_suggested' ? 'اقتراح ذكي' : 'طلب بشري'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 font-mono-nums text-[11px] text-rose-700">
                        {JSON.stringify(reqItem.oldValues)}
                      </td>
                      <td className="px-3 py-2.5 font-mono-nums text-[11px] text-teal-700">
                        {JSON.stringify(reqItem.newValues)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-800">{reqItem.requestedBy}</p>
                        <p className="text-[11px] text-slate-500">{reqItem.reason}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        {reqItem.status === 'pending' ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDecideChangeRequest(reqItem.id, 'approved')}
                              className="rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800"
                            >
                              اعتماد
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDecideChangeRequest(reqItem.id, 'rejected')}
                              className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                            >
                              رفض
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`font-semibold ${
                              reqItem.status === 'approved' ? 'text-teal-700' : 'text-rose-700'
                            }`}
                          >
                            {reqItem.status === 'approved' ? 'معتمد ومنفذ' : 'مرفوض'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(data.changeRequests ?? []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                        لا توجد طلبات تعديل مسجلة بعد.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Cross-School Official Transfers */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-blue-700" />
              طلبات النقل الرسمي بين المدارس بالرقم الوطني الموحد
            </h2>
            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full text-start text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">الطالب والرقم الوطني</th>
                    <th className="px-3 py-2 font-semibold">من مدرسة → إلى مدرسة</th>
                    <th className="px-3 py-2 font-semibold">الحالة</th>
                    <th className="px-3 py-2 font-semibold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data.transferRequests ?? []).map((tr) => (
                    <tr key={tr.id}>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{tr.studentName}</p>
                        <p className="text-[11px] font-mono-nums text-blue-800">
                          {tr.nationalPlatformId}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {branchNameMap.get(tr.fromBranchId) ?? tr.fromBranchId} →{' '}
                        <strong>{branchNameMap.get(tr.toBranchId) ?? tr.toBranchId}</strong> (
                        {tr.targetGrade})
                      </td>
                      <td className="px-3 py-2.5">{TRANSFER_STATUS_LABEL[tr.status]}</td>
                      <td className="px-3 py-2.5">
                        {(tr.status === 'pending_source' || tr.status === 'pending_destination') && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDecideTransfer(tr.id, 'approved')}
                              className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              موافقة وإتمام
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDecideTransfer(tr.id, 'rejected')}
                              className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800"
                            >
                              رفض
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(data.transferRequests ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                        لا توجد طلبات نقل نشطة. تبقى ملفات الطلاب معزولة تماماً عن أي مدرسة أخرى.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Safe Archive Vault + Configurable Approval Workflows */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Archive className="h-4 w-4 text-amber-700" />
                خزينة السجلات المؤرشفة والاستعادة الآمنة
              </h2>
              <div className="space-y-2">
                {(data.archivedRecords ?? []).map((arc) => (
                  <div
                    key={arc.id}
                    className="flex items-center justify-between gap-3 rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{arc.label}</p>
                      <p className="text-[11px] text-slate-500">
                        {ARCHIVE_CATEGORY_LABEL[arc.archiveCategory]} · السبب: {arc.reason}
                      </p>
                    </div>
                    {!arc.restored ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRestoreArchive(arc.id)}
                        className="rounded border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 whitespace-nowrap"
                      >
                        استعادة السجل
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-teal-700">تمت الاستعادة</span>
                    )}
                  </div>
                ))}
                {(data.archivedRecords ?? []).length === 0 && (
                  <p className="py-4 text-center text-xs text-slate-400">
                    لا توجد سجلات مؤرشفة حالياً.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-blue-700" />
                صلاحيات الاعتماد المفوضة داخل المدرسة
              </h2>
              <div className="space-y-2">
                {(data.approvalWorkflows ?? []).map((wf) => (
                  <div
                    key={wf.id}
                    className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <p className="font-bold text-slate-900">{wf.categoryLabel}</p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      المسؤول المفوض: <strong>{wf.delegatedOfficerTitle}</strong> · الأدوار المخولة:{' '}
                      {wf.allowedRoles.map((r) => USER_ROLE_LABEL[r]).join('، ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Immutable AuditLogs & RegistryVersions */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-slate-700" />
                سجل النسخ والتدقيق غير القابل للتعديل أو الحذف (Read-Only Audit Trail)
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                للقراءة فقط — محمي ضد الحذف والتلاعب
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="max-h-64 overflow-y-auto rounded border border-slate-200">
                <table className="w-full text-start text-[11px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">النسخة</th>
                      <th className="px-3 py-2">قبل التعديل</th>
                      <th className="px-3 py-2">بعد التعديل</th>
                      <th className="px-3 py-2">المعتمد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono-nums">
                    {(data.registryVersions ?? []).slice(0, 12).map((v) => (
                      <tr key={v.id}>
                        <td className="px-3 py-2 font-bold">
                          {v.entityType} v{v.version}
                        </td>
                        <td className="px-3 py-2 text-rose-700">
                          {JSON.stringify(v.snapshotBefore)}
                        </td>
                        <td className="px-3 py-2 text-teal-700">
                          {JSON.stringify(v.snapshotAfter)}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{v.approvedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="max-h-64 overflow-y-auto rounded border border-slate-200">
                <table className="w-full text-start text-[11px]">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">الوقت</th>
                      <th className="px-3 py-2">المنفذ</th>
                      <th className="px-3 py-2">الإجراء</th>
                      <th className="px-3 py-2">التفاصيل</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.auditLogs.slice(0, 15).map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 font-mono-nums whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="px-3 py-2 font-semibold">{log.actor}</td>
                        <td className="px-3 py-2 text-blue-800">{log.action}</td>
                        <td className="px-3 py-2 text-slate-600">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 4: UNIFIED SMART AI & BULK EXTRACTION (STAGED BEFORE COMMIT)   */}
      {/* ================================================================== */}
      {activeTab === 'smart_import' && (
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-blue-700" />
                  الاستخراج الذكي من Excel/CSV وملفات PDF وصور الوثائق (مراجعة بشرية قبل الحفظ)
                </h2>
                <p className="text-xs text-slate-500">
                  يكتشف التكرارات المحتملة والأخطاء الإملائية ويُعد السجلات للمراجعة دون أي تعديل
                  أو حذف تلقائي
                </p>
              </div>
              <button
                type="button"
                onClick={load1200CsvStressSample}
                className="rounded border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
              >
                تحميل نموذج 1,200 سجل + كشف التكرار والأخطاء
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="text-xs text-slate-700 space-y-1">
                <span>المدرسة المستهدفة</span>
                <select
                  value={impBranchId}
                  onChange={(e) => setImpBranchId(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {scopedBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>نوع السجلات</span>
                <select
                  value={impEntityType}
                  onChange={(e) => setImpEntityType(e.target.value as 'student' | 'teacher')}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="student">سجلات الطلاب</option>
                  <option value="teacher">سجلات الكادر والمدرسين</option>
                </select>
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>مصدر البيانات</span>
                <select
                  value={impSourceType}
                  onChange={(e) =>
                    setImpSourceType(e.target.value as BulkImportJob['sourceType'])
                  }
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="excel_csv">جدول Excel / CSV</option>
                  <option value="pdf_text">نص مستند PDF / إداري</option>
                  <option value="ocr_image">صورة استمارة / وثيقة (OCR)</option>
                </select>
              </label>
              <label className="text-xs text-slate-700 space-y-1">
                <span>رفع صورة وثيقة (اختياري)</span>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">{impImageBase64 ? impFileName : 'رفع صورة OCR'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileRead(e.target.files?.[0], 'ocr')}
                  />
                </label>
              </label>
            </div>

            <textarea
              rows={5}
              value={impRawText}
              onChange={(e) => setImpRawText(e.target.value)}
              placeholder="ألصق صفوف CSV (الاسم، الهاتف، الصف/القسم، ولي الأمر/المادة) أو نص وثيقة تسجيل..."
              className="w-full rounded-md border border-slate-300 bg-slate-50/70 p-3 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              {impSummary && <p className="text-xs font-medium text-teal-800">{impSummary}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunSmartExtract()}
                className="inline-flex items-center gap-1.5 rounded bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                تحليل واستخراج للمراجعة (بدون حفظ تلقائي)
              </button>
            </div>
          </div>

          {/* Staged Bulk Import Jobs */}
          {(data.bulkImportJobs ?? []).map((job) => (
            <div key={job.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    دفعة استيراد: {job.fileName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 font-mono-nums">
                    الإجمالي: <strong>{job.totalRows}</strong> · جاهز: {job.readyRows} · مكرر:{' '}
                    <span className="text-amber-700 font-bold">{job.duplicateRows}</span> · خطأ:{' '}
                    <span className="text-rose-700 font-bold">{job.errorRows}</span> · الحالة:{' '}
                    {job.status === 'committed' ? 'معتمد ومحفوظ' : 'بانتظار المراجعة والاعتماد'}
                  </p>
                </div>
                {job.status === 'staged_review' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCommitImport(job.id)}
                    className="rounded bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    اعتماد وحفظ السجلات السليمة ({job.readyRows})
                  </button>
                )}
              </div>

              <div className="max-h-64 overflow-y-auto rounded border border-slate-200">
                <table className="w-full text-start text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">الاسم المستخرج</th>
                      <th className="px-3 py-2">الصف / القسم</th>
                      <th className="px-3 py-2">الفحص الذكي</th>
                      <th className="px-3 py-2">الملاحظة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {job.extractedRows.slice(0, 50).map((row) => (
                      <tr key={row.rowIndex}>
                        <td className="px-3 py-2 font-mono-nums">{row.rowIndex}</td>
                        <td className="px-3 py-2 font-semibold">{row.fullName}</td>
                        <td className="px-3 py-2">{row.gradeOrDepartment}</td>
                        <td className="px-3 py-2 font-semibold">
                          {row.statusFlag === 'duplicate' ? (
                            <span className="text-amber-700">تكرار محتمل</span>
                          ) : row.statusFlag === 'error' ? (
                            <span className="text-rose-700">خطأ بيانات</span>
                          ) : row.statusFlag === 'spelling_fix' ? (
                            <span className="text-blue-700">تهذيب إملائي</span>
                          ) : (
                            <span className="text-teal-700">سليم</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-500">{row.suggestionNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {job.extractedRows.length > 50 && (
                <p className="text-[11px] text-slate-500 font-mono-nums">
                  يعرض أول 50 صفاً للمعاينة من أصل {job.extractedRows.length.toLocaleString('en-US')}{' '}
                  صف.
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ================================================================== */}
      {/* TAB 5: COMPULSORY ACCEPTANCE CRITERIA VERIFICATION SUITE (13)      */}
      {/* ================================================================== */}
      {activeTab === 'acceptance' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                فحوصات القبول الإلزامية لنظام الترفيع والسجل المركزي (13 معياراً)
              </h2>
              <p className="text-xs text-slate-500">
                تتحقق برمجياً من عدم ترفيع الراسب/المؤجل، منع التكرار، منع المعلم من الاعتماد
                الجماعي، عزل النقل بين المدارس، وأداء استيراد 1,000+ سجل
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunAcceptanceTests()}
              className="inline-flex items-center gap-2 rounded bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              تشغيل اختبارات القبول (13)
            </button>
          </div>

          {data.lastAcceptanceTest ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-md border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs">
                <span className="font-bold text-teal-900">
                  النتيجة: {data.lastAcceptanceTest.passedChecks} من{' '}
                  {data.lastAcceptanceTest.totalChecks} معيار قبول ناجح
                </span>
                <span className="font-mono-nums text-slate-600">
                  آخر تشغيل: {data.lastAcceptanceTest.executedAt}
                </span>
              </div>
              <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {data.lastAcceptanceTest.checks.map((chk) => (
                  <div
                    key={chk.code}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      {chk.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-rose-700" />
                      )}
                      <span className="font-bold text-slate-900">{chk.name}</span>
                    </div>
                    <span className="text-slate-600 font-mono-nums">{chk.details}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              اضغط &quot;تشغيل اختبارات القبول (13)&quot; لفحص كافة الشروط الإلزامية الآن.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export type BranchStatus = 'active' | 'expansion' | 'suspended';
export type SubscriptionPlan = 'starter' | 'pro' | 'enterprise' | 'unlimited';
export type StudentStatus = 'active' | 'suspended' | 'graduated';
export type TeacherStatus = 'active' | 'leave';
export type AttendanceStatus = 'present' | 'absent' | 'late';
export type InvoiceStatus = 'paid' | 'pending' | 'overdue';
export type UserRole = 'super_admin' | 'branch_manager' | 'teacher' | 'accountant' | 'parent' | 'student';
export type UserStatus = 'active' | 'disabled';
export type AnnouncementAudience = 'all' | 'teachers' | 'parents' | 'students';
export type AnnouncementPriority = 'normal' | 'important';
export type QuestionType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'definition'
  | 'essay'
  | 'math'
  | 'image_diagram'
  | 'reading_passage'
  | 'audio'
  | 'practical';

export type StaffCategory =
  | 'principal'
  | 'vice_principal'
  | 'permanent_teacher'
  | 'per_lesson_teacher'
  | 'hourly_teacher'
  | 'subject_teacher'
  | 'admin_staff'
  | 'exam_proctor'
  | 'supervisor'
  | 'temporary_staff';

export type StaffPayModel =
  | 'monthly_salary'
  | 'contract'
  | 'per_lesson'
  | 'hourly'
  | 'per_task'
  | 'per_exam';

export type ExamCategoryType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'midterm'
  | 'final'
  | 'mock'
  | 'oral'
  | 'practical'
  | 'online'
  | 'paper_upload';

export type ExamAnswerMode = 'system_direct' | 'blank_sheet_hybrid' | 'paper_photo_upload';

export type ProctorSessionStatus =
  | 'not_entered'
  | 'in_room'
  | 'answering'
  | 'disconnected'
  | 'help_requested'
  | 'submitted'
  | 'exited'
  | 're_allowed';

export type VirtualAgentRole =
  | 'smart_principal'
  | 'smart_vice_principal'
  | 'smart_teacher'
  | 'exam_assistant'
  | 'student_counselor'
  | 'parent_assistant'
  | 'smart_accountant'
  | 'admissions_officer'
  | 'tech_support';

export type BehaviorType = 'positive' | 'violation';
export type ExpenseCategory = 'payroll' | 'maintenance' | 'procurement' | 'utilities';

export interface SchoolFeatures {
  aiTutor: boolean;
  studio: boolean;
  virtualClass: boolean;
  store: boolean;
  transport: boolean;
}

export interface Branch {
  id: string;
  schoolCode?: string;
  parentSchoolId?: string;
  name: string;
  city: string;
  country?: string;
  address?: string;
  director: string;
  phone: string;
  capacity: number;
  maxTeachers?: number;
  maxStaff?: number;
  status: BranchStatus;
  subscriptionPlan?: SubscriptionPlan;
  unlimitedCapacity?: boolean;
  licenseExpiresAt?: string;
  monthlyFee?: number;
  features?: SchoolFeatures;
}

export interface Student {
  id: string;
  fullName: string;
  studentCode: string;
  nationalPlatformId?: string;
  photoUrl?: string;
  birthDate?: string;
  section?: string;
  archived?: boolean;
  branchId: string;
  grade: string;
  guardianName: string;
  guardianPhone: string;
  status: StudentStatus;
  enrolledAt: string;
  authorizedPickups?: string[];
  walletBalance?: number;
  rewardPoints?: number;
}

export interface Teacher {
  id: string;
  fullName: string;
  employeeCode: string;
  photoUrl?: string;
  qualifications?: string;
  contractType?: string;
  archived?: boolean;
  branchId: string;
  department: string;
  subject: string;
  phone: string;
  monthlySalary: number;
  status: TeacherStatus;
  staffCategory?: StaffCategory;
  payModel?: StaffPayModel;
  rateAmount?: number;
  weeklyLessonsQuota?: number;
  assignedGrades?: string;
  completedLessons?: number;
  cancelledLessons?: number;
  makeupLessons?: number;
  lateCount?: number;
  leaveDays?: number;
  payrollApproved?: boolean;
  loggedSessionKeys?: string[];
  contractEndsAt?: string;
  performanceScore?: number;
  leaveBalance?: number;
}

export interface Course {
  id: string;
  title: string;
  code: string;
  branchId: string;
  teacherId: string;
  grade: string;
  schedule: string;
  room: string;
  capacity: number;
  enrolledCount: number;
  studentIds?: string[];
}

export interface AttendanceRecord {
  id: string;
  date: string;
  branchId: string;
  studentId: string;
  status: AttendanceStatus;
  note: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  branchId: string;
  title: string;
  amount: number;
  dueDate: string;
  status: InvoiceStatus;
  paidAt: string | null;
}

export interface ExamGrade {
  id: string;
  studentId: string;
  courseId: string;
  branchId: string;
  examTitle: string;
  score: number;
  maxScore: number;
  previousScore?: number;
  examDate: string;
  remarks: string;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctIndex: number;
  points: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  modelAnswer?: string;
  passageOrMedia?: string;
  approvedByTeacher?: boolean;
}

export interface OnlineExam {
  id: string;
  title: string;
  courseId: string;
  branchId: string;
  examType?: ExamCategoryType;
  grade?: string;
  section?: string;
  teacherId?: string;
  examDate?: string;
  windowStart?: string;
  windowEnd?: string;
  periodNumber?: number;
  durationMinutes: number;
  totalScore?: number;
  passingScore?: number;
  maxAttempts?: number;
  allowReentry?: boolean;
  latePolicyMinutes?: number;
  allowedStudentIds?: string[];
  answerMode?: ExamAnswerMode;
  proctoringEnabled?: boolean;
  reviewApproved?: boolean;
  randomize: boolean;
  questions: ExamQuestion[];
  createdAt: string;
}

export interface ExamRoomSession {
  id: string;
  examId: string;
  branchId: string;
  studentId: string;
  status: ProctorSessionStatus;
  attemptNumber: number;
  startedAt: string;
  lastActiveAt: string;
  proctorWarnings: number;
  cameraActive: boolean;
  consentGiven: boolean;
  verificationNote?: string;
  timelineEvents: Array<{time: string; event: string}>;
}

export interface BlankAnswerPage {
  pageNumber: number;
  questionRef: string;
  textAnswer: string;
  drawingDataUrl?: string;
  uploadedFileName?: string;
  uploadedPreviewUrl?: string;
}

export interface ExamSubmission {
  id: string;
  receiptNumber: string;
  examId: string;
  branchId: string;
  studentId: string;
  attemptNumber: number;
  submittedAt: string;
  answers: Record<string, string | number>;
  blankSheetPages: BlankAnswerPage[];
  earnedObjectiveScore: number;
  maxScore: number;
  manualGradingPending: boolean;
  locked: boolean;
  teacherApprovedGrade: boolean;
  auditNote?: string;
}

export interface AiConversationLog {
  id: string;
  branchId: string;
  agentRole: VirtualAgentRole;
  userRole: UserRole;
  question: string;
  answerPreview: string;
  escalatedToHuman?: boolean;
  createdAt: string;
}

export interface IsolationTestReport {
  id: string;
  executedAt: string;
  passed: boolean;
  checks: Array<{
    name: string;
    passed: boolean;
    details: string;
  }>;
}

export interface GateLog {
  id: string;
  studentId: string;
  branchId: string;
  direction: 'in' | 'out';
  timestamp: string;
  pickupPerson: string;
  authorized: boolean;
  note: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  subject: string;
  stage: string;
  barcode: string;
  branchId: string;
  totalCopies: number;
  availableCopies: number;
  borrowedByStudentId: string | null;
  dueDate: string | null;
}

export interface BehaviorRecord {
  id: string;
  studentId: string;
  branchId: string;
  type: BehaviorType;
  points: number;
  category: string;
  description: string;
  recordedBy: string;
  date: string;
}

export interface BusRoute {
  id: string;
  busCode: string;
  driverName: string;
  driverPhone: string;
  routeName: string;
  stops: string;
  branchId: string;
  departureTime: string;
  status: 'on_time' | 'delayed';
  studentIds: string[];
}

export interface SmartMessage {
  id: string;
  branchId: string | 'all';
  senderName: string;
  senderRole: UserRole;
  recipientLabel: string;
  channel: 'chat' | 'alert' | 'broadcast';
  subject: string;
  body: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  branchId: string;
  title: string;
  hostName: string;
  participantName: string;
  date: string;
  time: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes: string;
}

export interface Expense {
  id: string;
  branchId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  vendor: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  module: string;
  details: string;
}

export type AnnouncementCategory =
  | 'general'
  | 'grade_section'
  | 'subject'
  | 'parents'
  | 'homework'
  | 'exam_schedule'
  | 'timetable_change'
  | 'results'
  | 'absence'
  | 'fees';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  branchId: string | 'all';
  audience: AnnouncementAudience;
  category?: AnnouncementCategory;
  targetGradeSection?: string;
  targetSubject?: string;
  priority: AnnouncementPriority;
  author: string;
  sentAtTime?: string;
  readBy?: string[];
  createdAt: string;
}

export interface SystemUser {
  id: string;
  fullName: string;
  username?: string;
  email: string;
  role: UserRole;
  branchId: string | 'all';
  status: UserStatus;
  lastLogin: string;
  twoFactorEnabled?: boolean;
  maxDevices?: number;
  activeSessions?: number;
  sessionVersion?: number;
  hasPassword?: boolean;
  isDefault?: boolean;
}

export interface AuthLoginResponse {
  token: string;
  user: SystemUser;
}

export interface CompanySettings {
  companyName: string;
  academicYear: string;
  currency: string;
  taxNumber: string;
  supportPhone: string;
  supportEmail: string;
  headquarters: string;
  sessionTimeoutMinutes?: number;
}

// --- New Next-Gen SMART SCHOOL AI Models ---

export type CurriculumMaterialType = 'lesson' | 'malzama' | 'explanation' | 'qa';

export interface CurriculumQaItem {
  id: string;
  question: string;
  answer: string;
}

export interface CurriculumLesson {
  id: string;
  branchId: string;
  courseId: string;
  grade: string;
  materialType?: CurriculumMaterialType;
  title: string;
  approvedBy: string;
  content: string;
  attachmentUrl?: string;
  qaItems?: CurriculumQaItem[];
  createdAt: string;
}

export interface StudentAdmission {
  id: string;
  receiptNumber: string;
  branchId: string;
  fullName: string;
  grade: string;
  birthDate?: string;
  guardianName: string;
  guardianPhone: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface AuthStatusResponse {
  ownerInitialized: boolean;
  hasEnvOwner: boolean;
  firebaseAuthEnabled?: boolean;
}

export interface PublicPortalPayload {
  companyName: string;
  academicYear: string;
  supportPhone: string;
  headquarters: string;
  branches: Array<{
    id: string;
    schoolCode?: string;
    name: string;
    city: string;
    country?: string;
    status: BranchStatus;
  }>;
  courses: Array<{
    id: string;
    title: string;
    code: string;
    branchId: string;
    grade: string;
    schedule: string;
  }>;
  curriculumLessons: CurriculumLesson[];
  studioLessons: Array<
    Pick<
      StudioLesson,
      | 'id'
      | 'branchId'
      | 'courseId'
      | 'unitTitle'
      | 'chapterTitle'
      | 'title'
      | 'teacherName'
      | 'durationLabel'
      | 'subtitleText'
      | 'audioSummaryScript'
      | 'slides'
      | 'createdAt'
    >
  >;
  announcements: Announcement[];
  revision: number;
}

export interface StudioSlide {
  heading: string;
  bullets: string[];
}

export interface StudioLesson {
  id: string;
  branchId: string;
  courseId: string;
  unitTitle: string;
  chapterTitle: string;
  title: string;
  teacherName: string;
  accessLevel: 'free' | 'subscribers';
  durationLabel: string;
  trimStartSec: number;
  trimEndSec: number;
  subtitleText: string;
  audioSummaryScript: string;
  slides: StudioSlide[];
  watermarkEnabled: boolean;
  meetingUrl?: string;
  recordingSaved: boolean;
  createdAt: string;
}

export interface ClassPoll {
  id: string;
  branchId: string;
  courseId: string;
  question: string;
  options: Array<{label: string; votes: number}>;
  active: boolean;
  createdAt: string;
}

export interface AdminTask {
  id: string;
  branchId: string;
  title: string;
  assignee: string;
  dueDate: string;
  priority: 'high' | 'normal';
  status: 'pending' | 'overdue' | 'completed';
}

export interface WalletTransaction {
  id: string;
  studentId: string;
  branchId: string;
  type: 'deposit' | 'tuition' | 'store' | 'reward';
  amount: number;
  description: string;
  date: string;
}

export interface DigitalCertificate {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  studentId: string;
  branchId: string;
  type: 'excellence' | 'transcript' | 'participation' | 'graduation';
  title: string;
  issuedBy: string;
  signedDigitally: boolean;
  issuedAt: string;
}

export interface ParentRequest {
  id: string;
  studentId: string;
  branchId: string;
  type: 'leave' | 'trip_approval' | 'document_request' | 'meeting_request';
  title: string;
  details: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface JobApplication {
  id: string;
  branchId: string;
  applicantName: string;
  email: string;
  phone: string;
  specialty: string;
  yearsExperience: number;
  interviewScore: number;
  status: 'new' | 'interview' | 'hired' | 'rejected';
  appliedAt: string;
  notes: string;
}

export interface StoreProduct {
  id: string;
  branchId: string;
  sku: string;
  name: string;
  category: 'books' | 'uniform' | 'stationery';
  price: number;
  stock: number;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  studentId: string;
  branchId: string;
  productId: string;
  productName: string;
  quantity: number;
  totalAmount: number;
  status: 'pending' | 'delivered';
  createdAt: string;
}

export interface SecurityAlert {
  id: string;
  timestamp: string;
  severity: 'high' | 'medium' | 'info';
  category:
    | 'login_anomaly'
    | 'device_limit'
    | 'permission_change'
    | 'student_file_access'
    | 'brute_force'
    | 'tenant_isolation';
  summary: string;
  actor: string;
  resolved: boolean;
}

// --- Smart Promotion, Central Registry & Tamper-Proof Governance Models ---

export type PromotionOutcome = 'passed' | 'failed' | 'deferred';
export type PromotionActionType = 'promote' | 'retain' | 'hold' | 'exception_promote';
export type PromotionBatchStatus = 'draft' | 'pending_approval' | 'approved' | 'rolled_back';
export type PromotionScopeType = 'single' | 'section' | 'grade' | 'all_passed';

export interface StudentAcademicHistory {
  id: string;
  studentId: string;
  branchId: string;
  academicYear: string;
  grade: string;
  section?: string;
  averagePct: number;
  outcome: PromotionOutcome;
  nextGrade?: string;
  decisionNote: string;
  approvedBy: string;
  recordedAt: string;
}

export interface PromotionBatch {
  id: string;
  branchId: string;
  sourceYear: string;
  targetYear: string;
  scope: PromotionScopeType;
  scopeLabel: string;
  counts: {
    passed: number;
    failed: number;
    deferred: number;
    total: number;
  };
  status: PromotionBatchStatus;
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rolledBackAt?: string;
  notes?: string;
}

export interface PromotionDecision {
  id: string;
  batchId: string;
  studentId: string;
  branchId: string;
  studentName: string;
  studentCode: string;
  currentGrade: string;
  section?: string;
  averagePct: number;
  resultsApproved: boolean;
  academicOutcome: PromotionOutcome;
  action: PromotionActionType;
  nextGrade: string;
  reason: string;
  finalized: boolean;
}

export interface StudentYearEnrollment {
  id: string;
  studentId: string;
  branchId: string;
  academicYear: string;
  grade: string;
  section?: string;
  status: 'active' | 'completed' | 'repeated' | 'transferred';
  enrolledAt: string;
}

export interface StudentStatusHistory {
  id: string;
  studentId: string;
  branchId: string;
  status: string;
  reason: string;
  changedBy: string;
  timestamp: string;
}

export type RegistryDocType =
  | 'photo'
  | 'id_card'
  | 'transcript'
  | 'contract'
  | 'certificate'
  | 'decision'
  | 'other';

export interface RegistryDocument {
  id: string;
  ownerType: 'student' | 'teacher' | 'branch';
  ownerId: string;
  branchId: string;
  title: string;
  docType: RegistryDocType;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  version: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface RegistryVersion {
  id: string;
  entityType: 'student' | 'teacher' | 'branch' | 'grade' | 'document';
  entityId: string;
  branchId: string;
  version: number;
  snapshotBefore: Record<string, unknown>;
  snapshotAfter: Record<string, unknown>;
  changeRequestId?: string;
  changedBy: string;
  approvedBy: string;
  timestamp: string;
}

export type ChangeRequestCategory =
  | 'basic_info'
  | 'approved_grade'
  | 'stage_grade'
  | 'document'
  | 'restore'
  | 'transfer'
  | 'exceptional_delete';

export interface ChangeRequest {
  id: string;
  branchId: string;
  entityType: 'student' | 'teacher' | 'grade' | 'branch' | 'document' | 'archive_restore' | 'transfer';
  entityId: string;
  entityLabel: string;
  category: ChangeRequestCategory;
  requestedBy: string;
  requestedRole: UserRole;
  reason: string;
  oldValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  source: 'manual' | 'ai_suggested';
  createdAt: string;
}

export interface ApprovalWorkflow {
  id: string;
  branchId: string;
  category: ChangeRequestCategory;
  categoryLabel: string;
  allowedRoles: UserRole[];
  delegatedOfficerTitle: string;
  requireReason: boolean;
}

export interface ApprovalDecision {
  id: string;
  requestId: string;
  branchId: string;
  decision: 'approved' | 'rejected';
  decidedBy: string;
  decidedRole: UserRole;
  comment: string;
  decidedAt: string;
}

export type ArchiveCategory =
  | 'withdrawn_student'
  | 'graduated_student'
  | 'resigned_staff'
  | 'suspended_branch';

export interface ArchivedRecord {
  id: string;
  branchId: string;
  entityType: 'student' | 'teacher' | 'branch';
  entityId: string;
  label: string;
  archiveCategory: ArchiveCategory;
  reason: string;
  archivedBy: string;
  archivedAt: string;
  snapshot: Record<string, unknown>;
  restored: boolean;
  restoredAt?: string;
}

export interface BulkImportExtractedRow {
  rowIndex: number;
  fullName: string;
  codeOrPhone: string;
  gradeOrDepartment: string;
  guardianOrSubject: string;
  statusFlag: 'ready' | 'duplicate' | 'spelling_fix' | 'error';
  suggestionNote: string;
}

export interface BulkImportJob {
  id: string;
  branchId: string;
  sourceType: 'excel_csv' | 'pdf_text' | 'ocr_image';
  entityType: 'student' | 'teacher';
  fileName: string;
  totalRows: number;
  duplicateRows: number;
  errorRows: number;
  readyRows: number;
  status: 'staged_review' | 'committed' | 'rejected';
  extractedRows: BulkImportExtractedRow[];
  createdBy: string;
  createdAt: string;
}

export interface StudentTransferRequest {
  id: string;
  studentId: string;
  nationalPlatformId: string;
  studentName: string;
  fromBranchId: string;
  toBranchId: string;
  targetGrade: string;
  reason: string;
  status: 'pending_source' | 'pending_destination' | 'completed' | 'rejected';
  requestedBy: string;
  sourceApprovedBy?: string;
  destApprovedBy?: string;
  createdAt: string;
  completedAt?: string;
}

export interface AcceptanceTestReport {
  id: string;
  executedAt: string;
  passed: boolean;
  totalChecks: number;
  passedChecks: number;
  checks: Array<{
    code: string;
    name: string;
    passed: boolean;
    details: string;
  }>;
}

export interface SchoolDatabase {
  companyName: string;
  academicYear: string;
  settings?: CompanySettings;
  branches: Branch[];
  students: Student[];
  teachers: Teacher[];
  courses: Course[];
  attendance: AttendanceRecord[];
  invoices: Invoice[];
  grades: ExamGrade[];
  onlineExams: OnlineExam[];
  examSessions?: ExamRoomSession[];
  examSubmissions?: ExamSubmission[];
  gateLogs: GateLog[];
  libraryBooks: LibraryBook[];
  behaviorRecords: BehaviorRecord[];
  busRoutes: BusRoute[];
  messages: SmartMessage[];
  meetings: Meeting[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  announcements: Announcement[];
  users: SystemUser[];
  curriculumLessons: CurriculumLesson[];
  studioLessons: StudioLesson[];
  classPolls: ClassPoll[];
  adminTasks: AdminTask[];
  walletTransactions: WalletTransaction[];
  certificates: DigitalCertificate[];
  parentRequests: ParentRequest[];
  jobApplications: JobApplication[];
  storeProducts: StoreProduct[];
  storeOrders: StoreOrder[];
  securityAlerts: SecurityAlert[];
  aiConversations?: AiConversationLog[];
  lastIsolationTest?: IsolationTestReport;
  studentAcademicHistory?: StudentAcademicHistory[];
  promotionBatches?: PromotionBatch[];
  promotionDecisions?: PromotionDecision[];
  studentYearEnrollments?: StudentYearEnrollment[];
  studentStatusHistory?: StudentStatusHistory[];
  registryDocuments?: RegistryDocument[];
  registryVersions?: RegistryVersion[];
  changeRequests?: ChangeRequest[];
  approvalWorkflows?: ApprovalWorkflow[];
  approvalDecisions?: ApprovalDecision[];
  archivedRecords?: ArchivedRecord[];
  bulkImportJobs?: BulkImportJob[];
  transferRequests?: StudentTransferRequest[];
  studentAdmissions?: StudentAdmission[];
  revision?: number;
  lastAcceptanceTest?: AcceptanceTestReport;
}

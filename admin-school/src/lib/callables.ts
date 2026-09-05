import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";
import type { BulletinTemplateConfig, TuitionInstallment } from "./types";

/** Wrappers typés des Cloud Functions utilisées par cette app (section 5 de FRONTEND-INTEGRATION-GUIDE.md). */

export type PaymentMethod = "especes" | "mtn_momo" | "orange_money" | "virement";

export interface RegisterStudentInput {
  schoolId: string;
  classId: string;
  nom: string;
  prenom: string;
  dateNaissance?: string;
  lieuNaissance?: string;
  sexe?: "M" | "F";
  isRepeater?: boolean;
  parent?: { nom: string; telephone: string; email?: string };
  registrationMethod: "capture_document" | "saisie_manuelle";
  documents?: { type: string; storagePath: string; ocrExtractedData?: unknown; verifiedByAdmin?: boolean }[];
  pendingStudentId?: string;
}

export const registerStudent = (input: RegisterStudentInput) =>
  httpsCallable<RegisterStudentInput, { studentId: string; matricule: string }>(functions, "registerStudent")(input);

export interface ExtractedRegistrationData {
  nom?: string;
  prenom?: string;
  dateNaissance?: string;
  lieuNaissance?: string;
  sexe?: "M" | "F";
  nomPere?: string;
  nomMere?: string;
  confidenceScore?: number;
}

export const extractRegistrationDocument = (input: { schoolId: string; storagePath: string; mimeType?: string }) =>
  httpsCallable<typeof input, { extracted: ExtractedRegistrationData; storagePath: string }>(
    functions,
    "extractRegistrationDocument"
  )(input);

export const generateRegistrationReceipt = (input: { schoolId: string; studentId: string }) =>
  httpsCallable<typeof input, { fileName: string; pdfBase64: string }>(functions, "generateRegistrationReceipt")(
    input
  );

export const updateStudentStatus = (input: {
  schoolId: string;
  studentId: string;
  status: "inscrit" | "desinscrit";
}) => httpsCallable<typeof input, { studentId: string; status: "inscrit" | "desinscrit" }>(functions, "updateStudentStatus")(input);

export interface RecordPaymentInput {
  schoolId: string;
  studentId: string;
  amount: number;
  installmentLabel?: string;
  paymentMethod: PaymentMethod;
}

export interface RecordPaymentResult {
  paymentId: string;
  receiptNumber: string;
  totalPaid: number;
  balanceDue: number;
  receipt: { fileName: string; pdfBase64: string };
}

export const recordPayment = (input: RecordPaymentInput) =>
  httpsCallable<RecordPaymentInput, RecordPaymentResult>(functions, "recordPayment")(input);

export interface OverdueStudent {
  studentId: string;
  matricule: string;
  nom: string;
  prenom: string;
  classId: string;
  className: string;
  balanceDue: number;
  lastOverdueInstallment: string;
  dueDate: string;
}

export const listOverdueStudents = (input: { schoolId: string }) =>
  httpsCallable<typeof input, { overdue: OverdueStudent[]; count: number }>(functions, "listOverdueStudents")(input);

export interface StudentStatement {
  student: { id: string; nom: string; prenom: string; matricule: string };
  tuitionAmount: number;
  totalPaid: number;
  balanceDue: number;
  payments: {
    paymentId: string;
    amount: number;
    installmentLabel?: string;
    paymentMethod: PaymentMethod;
    receiptNumber: string;
    recordedBy: string;
    paidAt: string;
  }[];
}

export const getStudentStatement = (input: { schoolId: string; studentId: string }) =>
  httpsCallable<typeof input, StudentStatement>(functions, "getStudentStatement")(input);

export interface ProcessScannedGradeSheetInput {
  schoolId: string;
  storagePath: string;
  mimeType?: string;
  /** Envoyés systématiquement par cette app (choisis avant le scan) — servent de vérification
   * croisée contre le QR décodé sur la photo depuis le 2026-09-02 : erreur `failed-precondition`
   * explicite en cas d'incohérence (mauvaise fiche photographiée), voir CHANGELOG-BACKEND.md. */
  classId: string;
  subjectId: string;
}

export interface ScannedSheetInfo {
  classId: string;
  subjectId: string;
  periodId: string;
  sequenceKey: string;
  detectedFromQr: boolean;
}

export interface ProcessScannedGradeSheetResult {
  validated: { studentId: string; fullName: string; value: number; confidence: number }[];
  lowConfidence: { studentId: string; fullName: string; value: number; confidence: number }[];
  studentsWithoutGrade: { studentId: string; fullName: string }[];
  unresolvedRows: { rawName: string; value: number }[];
  sourceImageStoragePath: string;
  /** Nouveau 2026-09-02 (suite) — période/séquence déduites du QR imprimé sur la fiche quand
   * lisible (`detectedFromQr: true`) ; absent/non fiable sur une fiche imprimée avant cette date. */
  sheetInfo?: ScannedSheetInfo;
}

export const processScannedGradeSheet = (input: ProcessScannedGradeSheetInput) =>
  httpsCallable<ProcessScannedGradeSheetInput, ProcessScannedGradeSheetResult>(
    functions,
    "processScannedGradeSheet"
  )(input);

/* ------------------------------------------------------------------------------------------ */
/* Configuration académique — configureClassSubjects (dispatché par `action`, section 5)        */
/* ------------------------------------------------------------------------------------------ */

export interface ClassInput {
  name: string;
  level?: string;
  classTeacherUid?: string;
  tuitionAmount?: number;
  tuitionInstallments?: TuitionInstallment[];
}

export const createClass = (input: { schoolId: string; data: ClassInput }) =>
  httpsCallable<{ action: "createClass" } & typeof input, { classId: string }>(
    functions,
    "configureClassSubjects"
  )({ action: "createClass", ...input });

export const updateClass = (input: { schoolId: string; classId: string; data: Partial<ClassInput> }) =>
  httpsCallable<{ action: "updateClass" } & typeof input, { classId: string }>(
    functions,
    "configureClassSubjects"
  )({ action: "updateClass", ...input });

export const deleteClass = (input: { schoolId: string; classId: string }) =>
  httpsCallable<{ action: "deleteClass" } & typeof input, { classId: string; deleted: true }>(
    functions,
    "configureClassSubjects"
  )({ action: "deleteClass", ...input });

export interface SubjectInput {
  name: string;
  coefficient?: number;
  category?: string;
  teacherUid?: string;
  order?: number;
}

export const createSubject = (input: { schoolId: string; classId: string; data: SubjectInput }) =>
  httpsCallable<{ action: "createSubject" } & typeof input, { classId: string; subjectId: string }>(
    functions,
    "configureClassSubjects"
  )({ action: "createSubject", ...input });

export const updateSubject = (input: {
  schoolId: string;
  classId: string;
  subjectId: string;
  data: Partial<SubjectInput>;
}) =>
  httpsCallable<{ action: "updateSubject" } & typeof input, { classId: string; subjectId: string }>(
    functions,
    "configureClassSubjects"
  )({ action: "updateSubject", ...input });

export const deleteSubject = (input: { schoolId: string; classId: string; subjectId: string }) =>
  httpsCallable<
    { action: "deleteSubject" } & typeof input,
    { classId: string; subjectId: string; deleted: true }
  >(
    functions,
    "configureClassSubjects"
  )({ action: "deleteSubject", ...input });

/* ------------------------------------------------------------------------------------------ */
/* Configuration académique — configureAcademicPeriods (dispatché par `action`, section 5)      */
/* ------------------------------------------------------------------------------------------ */

export interface AcademicPeriodInput {
  label: string;
  type: "trimestre" | "semestre";
  order?: number;
  startDate?: string;
  endDate?: string;
}

export const createAcademicPeriod = (input: { schoolId: string; data: AcademicPeriodInput }) =>
  httpsCallable<{ action: "create" } & typeof input, { periodId: string }>(
    functions,
    "configureAcademicPeriods"
  )({ action: "create", ...input });

export const updateAcademicPeriod = (input: {
  schoolId: string;
  periodId: string;
  data: Partial<AcademicPeriodInput>;
}) =>
  httpsCallable<{ action: "update" } & typeof input, { periodId: string }>(
    functions,
    "configureAcademicPeriods"
  )({ action: "update", ...input });

export const deleteAcademicPeriod = (input: { schoolId: string; periodId: string }) =>
  httpsCallable<{ action: "delete" } & typeof input, { periodId: string; deleted: true }>(
    functions,
    "configureAcademicPeriods"
  )({ action: "delete", ...input });

export const updateBulletinTemplateConfig = (input: {
  schoolId: string;
  bulletinTemplateConfig: BulletinTemplateConfig;
}) =>
  httpsCallable<{ action: "updateBulletinTemplateConfig" } & typeof input, { schoolId: string; updated: true }>(
    functions,
    "configureAcademicPeriods"
  )({ action: "updateBulletinTemplateConfig", ...input });

/* ------------------------------------------------------------------------------------------ */
/* Module Enseignants (rôle admin_ecole)                                                        */
/* ------------------------------------------------------------------------------------------ */

export interface CreateTeacherAccountInput {
  schoolId: string;
  nom: string;
  prenom: string;
  telephone?: string;
  email: string;
  password?: string;
  assignments: { classId: string; subjectId: string }[];
}

export const createTeacherAccount = (input: CreateTeacherAccountInput) =>
  httpsCallable<CreateTeacherAccountInput, { teacherId: string; email: string; temporaryPassword?: string }>(
    functions,
    "createTeacherAccount"
  )(input);

export const resetTeacherPassword = (input: { schoolId: string; teacherId: string; newPassword: string }) =>
  httpsCallable<typeof input, { teacherId: string; success: true }>(functions, "resetTeacherPassword")(input);

export const updateTeacherAssignments = (input: {
  schoolId: string;
  teacherId: string;
  assignments: { classId: string; subjectId: string }[];
}) =>
  httpsCallable<typeof input, { teacherId: string; assignments: { classId: string; subjectId: string }[] }>(
    functions,
    "updateTeacherAssignments"
  )(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Personnel d'encadrement (censeur / surveillant_general) - créé par admin_ecole seul   */
/* ------------------------------------------------------------------------------------------ */

export interface CreateStaffAccountInput {
  schoolId: string;
  role: "censeur" | "surveillant_general";
  nom: string;
  prenom: string;
  telephone?: string;
  email: string;
  password?: string;
}

export const createStaffAccount = (input: CreateStaffAccountInput) =>
  httpsCallable<
    CreateStaffAccountInput,
    { staffId: string; role: string; email: string; temporaryPassword?: string }
  >(functions, "createStaffAccount")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Pension — setClassTuition                                                             */
/* ------------------------------------------------------------------------------------------ */

export const setClassTuition = (input: {
  schoolId: string;
  classId: string;
  tuitionAmount: number;
  tuitionInstallments: TuitionInstallment[];
}) => httpsCallable<typeof input, { classId: string; tuitionAmount: number }>(functions, "setClassTuition")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Comptabilité et salaires (rôle admin_ecole)                                           */
/* ------------------------------------------------------------------------------------------ */

export interface SetStaffSalaryInput {
  schoolId: string;
  staffId?: string;
  nom: string;
  prenom: string;
  fonction: string;
  linkedTeacherId?: string;
  salaryAmount: number;
  paymentSchedule?: string;
}

export const setStaffSalary = (input: SetStaffSalaryInput) =>
  httpsCallable<SetStaffSalaryInput, { staffId: string }>(functions, "setStaffSalary")(input);

export const recordSalaryPayment = (input: { schoolId: string; staffId: string; month: string; amount: number }) =>
  httpsCallable<typeof input, { salaryPaymentId: string }>(functions, "recordSalaryPayment")(input);

export const addAccountingEntry = (input: {
  schoolId: string;
  type: "recette" | "depense";
  category: string;
  amount: number;
  description?: string;
  date?: string;
}) => httpsCallable<typeof input, { entryId: string }>(functions, "addAccountingEntry")(input);

export interface FinancialReport {
  period: { startDate: string; endDate: string };
  totalRecettes: number;
  totalDepenses: number;
  solde: number;
  byCategory: Record<string, { recettes: number; depenses: number }>;
  entryCount: number;
}

export const generateFinancialReport = (input: { schoolId: string; startDate: string; endDate: string }) =>
  httpsCallable<typeof input, FinancialReport>(functions, "generateFinancialReport")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Enseignants — portail de notes                                                        */
/* ------------------------------------------------------------------------------------------ */

export const generateEmptyGradeSheet = (input: {
  schoolId: string;
  classId: string;
  subjectId: string;
  periodId: string;
  /** Requis depuis le 2026-09-02 (CHANGELOG-BACKEND.md) — une fiche = une séquence, pour rester
   * cohérent avec processScannedGradeSheet/submitValidatedGrades qui ne traitent qu'une séquence
   * à la fois. Doit être une valeur de bulletinTemplateConfig.sequencesParPeriode. */
  sequenceKey: string;
}) => httpsCallable<typeof input, { fileName: string; pdfBase64: string }>(functions, "generateEmptyGradeSheet")(input);

export const submitValidatedGrades = (input: {
  schoolId: string;
  classId: string;
  subjectId: string;
  periodId: string;
  sequenceKey: string;
  grades: { studentId: string; value: number | null; confidence?: number }[];
  sourceImageStoragePath?: string;
  enteredVia?: "manuel" | "scan_ia";
}) => httpsCallable<typeof input, { count: number }>(functions, "submitValidatedGrades")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Correction de notes (nouveau 2026-09-04, hors cahier des charges initial)              */
/* ------------------------------------------------------------------------------------------ */

export const requestGradeCorrection = (input: {
  schoolId: string;
  studentId: string;
  subjectId: string;
  periodId: string;
  sequenceKey: string;
  /** 0-20, ou `null` pour "en réalité absent(e)". */
  requestedValue: number | null;
  reason: string;
}) => httpsCallable<typeof input, { requestId: string }>(functions, "requestGradeCorrection")(input);

export const reviewGradeCorrection = (input: {
  schoolId: string;
  requestId: string;
  decision: "approuvee" | "rejetee";
  reviewNote?: string;
}) =>
  httpsCallable<typeof input, { requestId: string; status: "approuvee" | "rejetee" }>(
    functions,
    "reviewGradeCorrection"
  )(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Bulletins (rôle admin_ecole)                                                          */
/* ------------------------------------------------------------------------------------------ */

export interface ComputeClassResultsResult {
  classId: string;
  periodId: string;
  studentCount: number;
  classProfileSnapshot: {
    moyenneClasse: number;
    moyenneMax: number;
    moyenneMin: number;
    tauxReussite: number;
    effectif: number;
  };
  results: { studentId: string; fullName: string; moyenneGenerale: number; rang: number }[];
}

export const computeClassResults = (input: { schoolId: string; classId: string; periodId: string }) =>
  httpsCallable<typeof input, ComputeClassResultsResult>(functions, "computeClassResults")(input);

export const generateBulletinPDF = (input: {
  schoolId: string;
  studentId: string;
  periodId: string;
  discipline?: Record<string, string | number>;
  travail?: Record<string, string | number>;
  decision?: string;
}) => httpsCallable<typeof input, { fileName: string; pdfBase64: string }>(functions, "generateBulletinPDF")(input);

export const confirmAndStoreBulletins = (input: {
  schoolId: string;
  classId: string;
  periodId: string;
  disciplineByStudentId?: Record<string, Record<string, string | number>>;
  travailByStudentId?: Record<string, Record<string, string | number>>;
  decisionByStudentId?: Record<string, string>;
}) =>
  httpsCallable<typeof input, { classId: string; periodId: string; studentCount: number; classBulletinStoragePath: string }>(
    functions,
    "confirmAndStoreBulletins"
  )(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Présences (rôle surveillant_general, + censeur/admin_ecole en override)               */
/* ------------------------------------------------------------------------------------------ */

export interface ScanAttendanceSheetInput {
  schoolId: string;
  classId: string;
  date: string;
  storagePath: string;
  mimeType?: string;
}

export interface ScanAttendanceSheetResult {
  validated: { studentId: string; fullName: string; value: "present" | "absent"; confidence: number }[];
  lowConfidence: { studentId: string; fullName: string; value: "present" | "absent" | null; confidence: number }[];
  studentsWithoutMark: { studentId: string; fullName: string }[];
  unresolvedRows: { rawName: string; value: string | null }[];
  sourceImageStoragePath: string;
  classId: string;
  date: string;
}

export const scanAttendanceSheet = (input: ScanAttendanceSheetInput) =>
  httpsCallable<ScanAttendanceSheetInput, ScanAttendanceSheetResult>(functions, "scanAttendanceSheet")(input);

export interface SubmitAttendanceInput {
  schoolId: string;
  classId: string;
  date: string;
  entries: { studentId: string; status: "present" | "absent" }[];
  enteredVia?: "manuel" | "scan";
  sourceImageStoragePath?: string;
}

export const submitAttendance = (input: SubmitAttendanceInput) =>
  httpsCallable<SubmitAttendanceInput, { attendanceId: string; count: number }>(functions, "submitAttendance")(input);

export const configureAttendanceSettings = (input: { schoolId: string; alertThreshold: number }) =>
  httpsCallable<typeof input, { schoolId: string; alertThreshold: number }>(
    functions,
    "configureAttendanceSettings"
  )(input);

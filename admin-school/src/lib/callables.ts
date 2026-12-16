import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { backend } from "./api";
import { auth, db } from "./firebase";
import type { BulletinTemplateConfig, TuitionInstallment } from "./types";
import type { ExtractedStudent } from "./studentImport";
import type { Enseignement, SchoolProfile, Section } from "./curriculum/types";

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
  backend.callable<RegisterStudentInput, { studentId: string; matricule: string }>("registerStudent")(input);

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
  backend.callable<typeof input, { extracted: ExtractedRegistrationData; storagePath: string }>("extractRegistrationDocument")(input);

export const extractStudentList = (input: { schoolId: string; storagePath: string; mimeType: string; fileName: string }) =>
  backend.callable<typeof input, { students: ExtractedStudent[]; placesRestantes: number }>("extractStudentList")(input);

export interface BatchStudentInput {
  nom: string;
  prenom: string;
  sexe: "M" | "F" | null;
  dateNaissance: string | null;
  isRepeater: boolean;
}

export const registerStudentsBatch = (input: { schoolId: string; classId: string; students: BatchStudentInput[] }) =>
  backend.callable<typeof input, { count: number; matricules: string[] }>("registerStudentsBatch")(input);

export const generateRegistrationReceipt = (input: { schoolId: string; studentId: string }) =>
  backend.callable<typeof input, { fileName: string; pdfBase64: string }>("generateRegistrationReceipt")(
    input
  );

export const updateStudentStatus = (input: {
  schoolId: string;
  studentId: string;
  status: "inscrit" | "desinscrit";
}) => backend.callable<typeof input, { studentId: string; status: "inscrit" | "desinscrit" }>("updateStudentStatus")(input);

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
  backend.callable<RecordPaymentInput, RecordPaymentResult>("recordPayment")(input);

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
  backend.callable<typeof input, { overdue: OverdueStudent[]; count: number }>("listOverdueStudents")(input);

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
  backend.callable<typeof input, StudentStatement>("getStudentStatement")(input);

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
  backend.callable<ProcessScannedGradeSheetInput, ProcessScannedGradeSheetResult>("processScannedGradeSheet")(input);

/* ------------------------------------------------------------------------------------------ */
/* Configuration académique — configureClassSubjects (dispatché par `action`, section 5)        */
/* ------------------------------------------------------------------------------------------ */

export interface ClassInput {
  name: string;
  level?: string;
  levelId?: string;
  section?: Section;
  /** Matières créées avec la classe (liste proposée ajustée). */
  subjects?: SubjectInput[];
  classTeacherUid?: string;
  tuitionAmount?: number;
  tuitionInstallments?: TuitionInstallment[];
}

export const createClass = (input: { schoolId: string; data: ClassInput }) =>
  backend.callable<{ action: "createClass" } & typeof input, { classId: string }>("configureClassSubjects")({ action: "createClass", ...input });

export const updateClass = (input: { schoolId: string; classId: string; data: Partial<ClassInput> }) =>
  backend.callable<{ action: "updateClass" } & typeof input, { classId: string }>("configureClassSubjects")({ action: "updateClass", ...input });

export const deleteClass = (input: { schoolId: string; classId: string }) =>
  backend.callable<{ action: "deleteClass" } & typeof input, { classId: string; deleted: true }>("configureClassSubjects")({ action: "deleteClass", ...input });

export interface SubjectInput {
  name: string;
  coefficient?: number;
  category?: string;
  teacherUid?: string;
  order?: number;
}

export const createSubject = (input: { schoolId: string; classId: string; data: SubjectInput }) =>
  backend.callable<{ action: "createSubject" } & typeof input, { classId: string; subjectId: string }>("configureClassSubjects")({ action: "createSubject", ...input });

export const updateSubject = (input: {
  schoolId: string;
  classId: string;
  subjectId: string;
  data: Partial<SubjectInput>;
}) =>
  backend.callable<{ action: "updateSubject" } & typeof input, { classId: string; subjectId: string }>("configureClassSubjects")({ action: "updateSubject", ...input });

export const deleteSubject = (input: { schoolId: string; classId: string; subjectId: string }) =>
  backend.callable<
    { action: "deleteSubject" } & typeof input,
    { classId: string; subjectId: string; deleted: true }
  >("configureClassSubjects")({ action: "deleteSubject", ...input });

export interface BatchClassInput {
  name: string;
  level: string;
  levelId?: string;
  section?: Section;
  tuitionAmount?: number;
  subjects: SubjectInput[];
}

/** Création de plusieurs classes et de leurs matières : tout ou rien. */
export const createClassesBatch = (input: { schoolId: string; data: { classes: BatchClassInput[] } }) =>
  backend.callable<{ action: "createClassesBatch" } & typeof input, { classIds: string[] }>("configureClassSubjects")({ action: "createClassesBatch", ...input });

/** Ajoute des matières à une classe ; celles déjà présentes (même nom) sont ignorées. */
export const addSubjectsBatch = (input: { schoolId: string; classId: string; data: { subjects: SubjectInput[] } }) =>
  backend.callable<{ action: "addSubjectsBatch" } & typeof input, { classId: string; added: number }>("configureClassSubjects")({ action: "addSubjectsBatch", ...input });

/** Profil pédagogique de l'école (réservé au chef d'établissement). */
export const setSchoolProfile = (input: { schoolId: string; data: SchoolProfile }) =>
  backend.callable<{ action: "setSchoolProfile" } & typeof input, { ok: true }>("configureClassSubjects")({ action: "setSchoolProfile", ...input });

/* ------------------------------------------------------------------------------------------ */
/* Configuration académique — configureAcademicPeriods (dispatché par `action`, section 5)      */
/* ------------------------------------------------------------------------------------------ */

export interface AcademicPeriodInput {
  label: string;
  type: "trimestre" | "semestre";
  order?: number;
  startDate?: string;
  endDate?: string;
  sequences?: { key: string; label: string }[];
}

export const createAcademicPeriod = (input: { schoolId: string; data: AcademicPeriodInput }) =>
  backend.callable<{ action: "create" } & typeof input, { periodId: string }>("configureAcademicPeriods")({ action: "create", ...input });

export const updateAcademicPeriod = (input: {
  schoolId: string;
  periodId: string;
  data: Partial<AcademicPeriodInput>;
}) =>
  backend.callable<{ action: "update" } & typeof input, { periodId: string }>("configureAcademicPeriods")({ action: "update", ...input });

export const deleteAcademicPeriod = (input: { schoolId: string; periodId: string }) =>
  backend.callable<{ action: "delete" } & typeof input, { periodId: string; deleted: true }>("configureAcademicPeriods")({ action: "delete", ...input });

/** Trimestres et séquences par défaut, pour un établissement qui n'a encore aucune période. */
export const createDefaultPeriods = (input: { schoolId: string }) =>
  backend.callable<{ action: "createDefaults" } & typeof input, { created: number }>("configureAcademicPeriods")({ action: "createDefaults", ...input });

/** Ajoute les séquences par défaut aux trimestres 1 à 3 qui n'en ont pas. */
export const completePeriodSequences = (input: { schoolId: string }) =>
  backend.callable<{ action: "completeSequences" } & typeof input, { updated: number }>("configureAcademicPeriods")({ action: "completeSequences", ...input });

export const updateBulletinTemplateConfig = (input: {
  schoolId: string;
  bulletinTemplateConfig: BulletinTemplateConfig;
}) =>
  backend.callable<{ action: "updateBulletinTemplateConfig" } & typeof input, { schoolId: string; updated: true }>("configureAcademicPeriods")({ action: "updateBulletinTemplateConfig", ...input });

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
  backend.callable<CreateTeacherAccountInput, { teacherId: string; email: string; temporaryPassword?: string }>("createTeacherAccount")(input);

export const resetTeacherPassword = (input: { schoolId: string; teacherId: string; newPassword: string }) =>
  backend.callable<typeof input, { teacherId: string; success: true }>("resetTeacherPassword")(input);

export const updateTeacherAssignments = (input: {
  schoolId: string;
  teacherId: string;
  assignments: { classId: string; subjectId: string }[];
}) =>
  backend.callable<typeof input, { teacherId: string; assignments: { classId: string; subjectId: string }[] }>("updateTeacherAssignments")(input);

/* ------------------------------------------------------------------------------------------ */
/* Personnel d'encadrement (censeur, surveillant général, secrétaire) - créé par admin_ecole seul */
/* ------------------------------------------------------------------------------------------ */

export interface CreateStaffAccountInput {
  schoolId: string;
  role: "censeur" | "surveillant_general" | "secretaire";
  nom: string;
  prenom: string;
  telephone?: string;
  email: string;
  password?: string;
}

export const createStaffAccount = (input: CreateStaffAccountInput) =>
  backend.callable<
    CreateStaffAccountInput,
    { staffId: string; role: string; email: string; temporaryPassword?: string }
  >("createStaffAccount")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Pension — setClassTuition                                                             */
/* ------------------------------------------------------------------------------------------ */

export const setClassTuition = (input: {
  schoolId: string;
  classId: string;
  tuitionAmount: number;
  tuitionInstallments: TuitionInstallment[];
}) => backend.callable<typeof input, { classId: string; tuitionAmount: number }>("setClassTuition")(input);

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
  backend.callable<SetStaffSalaryInput, { staffId: string }>("setStaffSalary")(input);

export const recordSalaryPayment = (input: { schoolId: string; staffId: string; month: string; amount: number }) =>
  backend.callable<typeof input, { salaryPaymentId: string }>("recordSalaryPayment")(input);

export const addAccountingEntry = (input: {
  schoolId: string;
  type: "recette" | "depense";
  category: string;
  amount: number;
  description?: string;
  date?: string;
}) => backend.callable<typeof input, { entryId: string }>("addAccountingEntry")(input);

export interface FinancialReport {
  period: { startDate: string; endDate: string };
  totalRecettes: number;
  totalDepenses: number;
  solde: number;
  byCategory: Record<string, { recettes: number; depenses: number }>;
  entryCount: number;
}

export const generateFinancialReport = (input: { schoolId: string; startDate: string; endDate: string }) =>
  backend.callable<typeof input, FinancialReport>("generateFinancialReport")(input);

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
}) => backend.callable<typeof input, { fileName: string; pdfBase64: string }>("generateEmptyGradeSheet")(input);

/**
 * Écrit les notes directement dans Firestore (sans Cloud Function), pour qu'elles ne dépendent
 * d'aucun serveur : les règles de sécurité (backend/firestore.rules, `validGradeWrite`) font les
 * mêmes contrôles que l'ancienne fonction : rôle, matière de l'enseignant, note de 0 à 20,
 * période existante. Un document par élève/matière/séquence : une nouvelle saisie remplace.
 */
export async function submitValidatedGrades(input: {
  schoolId: string;
  classId: string;
  subjectId: string;
  periodId: string;
  sequenceKey: string;
  grades: { studentId: string; value: number | null; absence?: "non_justifiee" | "justifiee" | null; confidence?: number }[];
  sourceImageStoragePath?: string;
  enteredVia?: "manuel" | "scan_ia";
}): Promise<{ data: { count: number } }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Session expirée : reconnectez-vous.");
  if (input.grades.length === 0) throw new Error("Aucune note à enregistrer.");
  for (const g of input.grades) {
    if (g.value != null && (!Number.isFinite(g.value) || g.value < 0 || g.value > 20)) {
      throw new Error("Chaque note doit être comprise entre 0 et 20.");
    }
  }
  // 400 écritures par lot (limite Firestore : 500).
  for (let i = 0; i < input.grades.length; i += 400) {
    const batch = writeBatch(db);
    for (const g of input.grades.slice(i, i + 400)) {
      const id = `${g.studentId}_${input.subjectId}_${input.periodId}_${input.sequenceKey}`;
      batch.set(doc(db, `schools/${input.schoolId}/grades/${id}`), {
        studentId: g.studentId,
        classId: input.classId,
        subjectId: input.subjectId,
        periodId: input.periodId,
        value: g.value ?? null,
        absence: g.value == null ? (g.absence ?? "non_justifiee") : null,
        sequenceKey: input.sequenceKey,
        enteredVia: input.enteredVia || "manuel",
        sourceImageStoragePath: input.sourceImageStoragePath || null,
        confidenceScore: g.confidence ?? null,
        status: "validee",
        enteredBy: uid,
        enteredAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (err) {
      if ((err as { code?: string }).code === "permission-denied") {
        throw new Error("Enregistrement refusé : cette classe ou cette matière ne vous est pas assignée, ou la période est invalide.");
      }
      throw err;
    }
  }
  return { data: { count: input.grades.length } };
}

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
}) => backend.callable<typeof input, { requestId: string }>("requestGradeCorrection")(input);

export const reviewGradeCorrection = (input: {
  schoolId: string;
  requestId: string;
  decision: "approuvee" | "rejetee";
  reviewNote?: string;
}) =>
  backend.callable<typeof input, { requestId: string; status: "approuvee" | "rejetee" }>("reviewGradeCorrection")(input);

/* ------------------------------------------------------------------------------------------ */
/* Module Bulletins (rôle admin_ecole)                                                          */
/* ------------------------------------------------------------------------------------------ */

/** Portée d'un bulletin : une séquence, ou le trimestre (bilan annuel inclus au dernier). */
export interface BulletinScopeInput {
  scope?: "sequence" | "trimestre";
  sequenceKey?: string;
}

export interface ComputeClassResultsResult {
  classId: string;
  periodId: string;
  scope: "sequence" | "trimestre";
  sequenceKey: string | null;
  title: string;
  studentCount: number;
  classProfileSnapshot: {
    moyenneClasse: number;
    moyenneMax: number;
    moyenneMin: number;
    tauxReussite: number;
    effectif: number;
  };
  results: {
    studentId: string;
    fullName: string;
    moyenneGenerale: number | null;
    rang: number | null;
    annual: { moyenneGenerale: number | null; rang: number | null } | null;
  }[];
}

export const computeClassResults = (input: { schoolId: string; classId: string; periodId: string } & BulletinScopeInput) =>
  backend.callable<typeof input, ComputeClassResultsResult>("computeClassResults")(input);

export const generateBulletinPDF = (input: BulletinScopeInput & {
  schoolId: string;
  studentId: string;
  periodId: string;
  discipline?: Record<string, string | number>;
  travail?: Record<string, string | number>;
  decision?: string;
}) => backend.callable<typeof input, { fileName: string; pdfBase64: string }>("generateBulletinPDF")(input);

export const confirmAndStoreBulletins = (input: BulletinScopeInput & {
  schoolId: string;
  classId: string;
  periodId: string;
  disciplineByStudentId?: Record<string, Record<string, string | number>>;
  travailByStudentId?: Record<string, Record<string, string | number>>;
  decisionByStudentId?: Record<string, string>;
}) =>
  // Un PDF par élève puis la fusion : bien plus que les 70 s d'attente par défaut. Un peu
  // au-delà des 300 s accordées à la fonction, pour recevoir sa réponse.
  backend.callable<typeof input, { classId: string; periodId: string; studentCount: number; classBulletinStoragePath: string }>(
    "confirmAndStoreBulletins",
    { timeout: 310_000 }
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
  backend.callable<ScanAttendanceSheetInput, ScanAttendanceSheetResult>("scanAttendanceSheet")(input);

export interface SubmitAttendanceInput {
  schoolId: string;
  classId: string;
  date: string;
  entries: { studentId: string; status: "present" | "absent" }[];
  enteredVia?: "manuel" | "scan";
  sourceImageStoragePath?: string;
}

export const submitAttendance = (input: SubmitAttendanceInput) =>
  backend.callable<SubmitAttendanceInput, { attendanceId: string; count: number }>("submitAttendance")(input);

/** Heures d'absence d'une classe pour une séquence (justifiées / non justifiées). */
export const submitAbsenceHours = (input: {
  schoolId: string;
  classId: string;
  periodId: string;
  sequenceKey: string;
  entries: { studentId: string; justifiees: number; nonJustifiees: number }[];
}) => backend.callable<typeof input, { count: number }>("submitAbsenceHours")(input);

export const configureAttendanceSettings = (input: { schoolId: string; alertThreshold: number }) =>
  backend.callable<typeof input, { schoolId: string; alertThreshold: number }>("configureAttendanceSettings")(input);

/** Inscription en ligne au palier gratuit Découverte (appel public, sans compte). */
export interface SignupSchoolInput {
  schoolName: string;
  type: "primaire" | "secondaire" | "superieur";
  city: string;
  adminName: string;
  phone: string;
  email: string;
  password: string;
  consent: boolean;
  /** Champ piège anti-robot : toujours vide pour un humain. */
  website: string;
  /** Temps passé sur le formulaire, en ms (anti-robot). */
  elapsedMs: number;
  /** Profil pédagogique (primaire et secondaire). */
  sections?: Section[];
  enseignements?: Enseignement[];
}

export const signupSchool = (input: SignupSchoolInput) =>
  backend.callable<SignupSchoolInput, { schoolId: string; email: string }>("signupSchool")(input);

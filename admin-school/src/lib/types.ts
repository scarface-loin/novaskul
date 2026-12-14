import type { Timestamp } from "firebase/firestore";
import type { Enseignement, Section } from "./curriculum/types";

/** Modèle Firestore /schools/{schoolId}/... en lecture directe (section 4 de FRONTEND-INTEGRATION-GUIDE.md).
 * Un champ "date" écrit côté serveur (hors académicPeriods.startDate/endDate, explicitement documentés
 * comme chaînes libres) revient en lecture directe comme un `Timestamp` natif, jamais une chaîne — à
 * convertir avec `.toDate()` avant tout rendu ou formatage (react-error #31 sinon, cf. incident
 * addAccountingEntry). */

export interface School {
  name: string;
  type: "primaire" | "secondaire" | "superieur";
  /** Profil pédagogique : sections (les deux = école bilingue) et, au secondaire, enseignements. */
  sections?: Section[];
  enseignements?: Enseignement[];
  address?: string;
  phone?: string;
  code: string;
  logoUrl: string | null;
  maxStudents: number;
  currentStudentCount: number;
  adminEmail: string;
  status: "active" | "suspendu";
  academicYear: string;
  bulletinTemplateConfig?: BulletinTemplateConfig;
  /** Le personnel d'administration (surveillants généraux) peut consulter et saisir toutes les notes. */
  staffGradeAccess?: boolean;
}

export interface TuitionInstallment {
  label: string;
  amount?: number;
  percentage?: number;
  dueDate?: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  level?: string;
  /** Niveau du catalogue (classes créées depuis une liste proposée). */
  levelId?: string | null;
  section?: Section | null;
  effectif: number;
  classTeacherUid?: string;
  tuitionAmount?: number;
  tuitionInstallments?: TuitionInstallment[];
}

export interface Subject {
  id: string;
  name: string;
  coefficient?: number;
  category?: string;
  teacherUid?: string;
  order?: number;
}

export interface PeriodSequence {
  key: string;
  label: string;
}

export interface AcademicPeriod {
  id: string;
  label: string;
  type: "trimestre" | "semestre";
  order?: number;
  startDate?: string;
  endDate?: string;
  /** Séquences du trimestre (2 par défaut) ; absent : liste globale `sequencesParPeriode`. */
  sequences?: PeriodSequence[];
}

export interface BulletinDomaine {
  key: string;
  label: string;
}

export interface AppreciationThreshold {
  min: number;
  label: string;
}

export interface BulletinTemplateConfig {
  bulletinScope: "trimestriel" | "annuel";
  sequencesParPeriode: string[];
  regroupementParDomaine: boolean;
  domaines: BulletinDomaine[];
  seuilsAppreciation: AppreciationThreshold[];
  seuilReussite: number;
  champsDiscipline: string[];
  mentionsTravail: string[];
  decisionsConseilClasse: string[];
}

export interface Staff {
  id: string;
  nom: string;
  prenom: string;
  fonction: string;
  linkedTeacherId?: string | null;
  salaryAmount: number;
  paymentSchedule?: string;
}

export interface SalaryPayment {
  id: string;
  staffId: string;
  month: string;
  amount: number;
  paidAt: Timestamp;
  status?: string;
}

export interface AccountingEntry {
  id: string;
  type: "recette" | "depense";
  category: string;
  amount: number;
  description?: string;
  date: Timestamp;
  relatedPaymentId?: string;
}

export interface Grade {
  id: string;
  studentId: string;
  classId: string;
  subjectId: string;
  periodId: string;
  value: number | null;
  /** Note vide : absence non justifiée (comptée 0) ou justifiée (non comptée). */
  absence?: "non_justifiee" | "justifiee" | null;
  sequenceKey: string;
  enteredVia: "manuel" | "scan_ia";
  status: "brouillon" | "validee";
}

export interface BulletinResult {
  studentId: string;
  fullName: string;
  moyenneGenerale: number;
  rang: number;
}

export interface ClassProfileSnapshot {
  moyenneClasse: number;
  moyenneMax: number;
  moyenneMin: number;
  tauxReussite: number;
  effectif: number;
}

export interface Bulletin {
  id: string;
  studentId: string;
  classId: string;
  periodId: string;
  /** Absent sur les anciens bulletins : trimestre. */
  scope?: "sequence" | "trimestre";
  sequenceKey?: string | null;
  title?: string;
  status: "brouillon" | "confirme";
  pdfStoragePath?: string;
  /** true si une note a été corrigée (module Correction de notes) après ce calcul — le bulletin
   * doit être recalculé (computeClassResults) avant d'être à nouveau distribué. */
  staleAfterCorrection?: boolean;
}

export interface Student {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  dateNaissance?: string;
  lieuNaissance?: string;
  sexe?: "M" | "F";
  classId: string;
  isRepeater?: boolean;
  parent?: { nom: string; telephone: string; email?: string };
  registrationMethod: "capture_document" | "saisie_manuelle" | "import_liste";
  status: "inscrit" | "desinscrit";
  totalPaid: number;
  balanceDue: number;
}

/** /schools/{schoolId}/gradeCorrectionRequests/{requestId} — module Correction de notes,
 * nouveau 2026-09-04 (hors cahier des charges initial, voir CHANGELOG-BACKEND.md). */
export interface GradeCorrectionRequest {
  id: string;
  gradeId: string;
  studentId: string;
  classId: string;
  subjectId: string;
  periodId: string;
  sequenceKey: string;
  currentValue: number | null;
  requestedValue: number | null;
  reason: string;
  requestedBy: string;
  status: "en_attente" | "approuvee" | "rejetee";
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: Timestamp;
  reviewedAt?: Timestamp;
}

export interface Teacher {
  id: string;
  nom: string;
  prenom: string;
  telephone?: string;
  email: string;
  authUid: string;
  assignments: { classId: string; subjectId: string }[];
  status: "actif" | "inactif";
}

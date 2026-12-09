import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  AcademicPeriod,
  AccountingEntry,
  Bulletin,
  Grade,
  GradeCorrectionRequest,
  SalaryPayment,
  School,
  SchoolClass,
  Staff,
  Student,
  Subject,
  Teacher,
} from "./types";

/**
 * Lectures Firestore directes — encouragées pour les listes/tableaux de bord (section 1 de
 * FRONTEND-INTEGRATION-GUIDE.md). Les règles de sécurité filtrent déjà par rôle/établissement à
 * partir du token connecté : rien à filtrer manuellement côté client au-delà de ce que fait le
 * serveur (ex. un enseignant ne verra que ses classes assignées).
 */

export async function getSchool(schoolId: string): Promise<School | null> {
  const snap = await getDoc(doc(db, "schools", schoolId));
  return snap.exists() ? (snap.data() as School) : null;
}

export function listenSchool(
  schoolId: string,
  onData: (school: School | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, "schools", schoolId),
    (snap) => onData(snap.exists() ? (snap.data() as School) : null),
    onError
  );
}

export function listenStudents(
  schoolId: string,
  onData: (students: Student[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "students"), orderBy("nom"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, "id">) }))),
    onError
  );
}

export function listenStudentsByClass(
  schoolId: string,
  classId: string,
  onData: (students: Student[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "schools", schoolId, "students"),
    where("classId", "==", classId),
    where("status", "==", "inscrit"),
    orderBy("nom")
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, "id">) }))),
    onError
  );
}

export async function getStudent(schoolId: string, studentId: string): Promise<Student | null> {
  const snap = await getDoc(doc(db, "schools", schoolId, "students", studentId));
  return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Student, "id">) }) : null;
}

export function listenClasses(
  schoolId: string,
  onData: (classes: SchoolClass[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "classes"), orderBy("name"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolClass, "id">) }))),
    onError
  );
}

export function listenSubjects(
  schoolId: string,
  classId: string,
  onData: (subjects: Subject[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "classes", classId, "subjects"), orderBy("order"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, "id">) }))),
    onError
  );
}

export async function getTeacher(schoolId: string, uid: string): Promise<Teacher | null> {
  const snap = await getDoc(doc(db, "schools", schoolId, "teachers", uid));
  return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Teacher, "id">) }) : null;
}

export function listenTeachers(
  schoolId: string,
  onData: (teachers: Teacher[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "teachers"), orderBy("nom"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Teacher, "id">) }))),
    onError
  );
}

export async function getClass(schoolId: string, classId: string): Promise<SchoolClass | null> {
  const snap = await getDoc(doc(db, "schools", schoolId, "classes", classId));
  return snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<SchoolClass, "id">) }) : null;
}

export async function getSubjectName(schoolId: string, classId: string, subjectId: string): Promise<string | null> {
  const snap = await getDoc(doc(db, "schools", schoolId, "classes", classId, "subjects", subjectId));
  return snap.exists() ? ((snap.data().name as string) ?? null) : null;
}

/** Toutes les classes, lecture ponctuelle (sélecteur classe/matière de la direction et du secrétariat). */
export async function getClasses(schoolId: string): Promise<SchoolClass[]> {
  const snap = await getDocs(query(collection(db, "schools", schoolId, "classes"), orderBy("name")));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolClass, "id">) }));
}

/** Lecture ponctuelle (pas de temps réel nécessaire) pour peupler un sélecteur, ex. constructeur
 * d'affectations enseignant. */
export async function getSubjects(schoolId: string, classId: string): Promise<Subject[]> {
  const q = query(collection(db, "schools", schoolId, "classes", classId, "subjects"), orderBy("order"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subject, "id">) }));
}

export function listenAcademicPeriods(
  schoolId: string,
  onData: (periods: AcademicPeriod[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "academicPeriods"), orderBy("order"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicPeriod, "id">) }))),
    onError
  );
}

export function listenStaff(
  schoolId: string,
  onData: (staff: Staff[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "staff"), orderBy("nom"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Staff, "id">) }))),
    onError
  );
}

export function listenSalaryPayments(
  schoolId: string,
  onData: (payments: SalaryPayment[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "salaryPayments"), orderBy("paidAt", "desc"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SalaryPayment, "id">) }))),
    onError
  );
}

export function listenAccountingEntries(
  schoolId: string,
  onData: (entries: AccountingEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "accountingEntries"), orderBy("date", "desc"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AccountingEntry, "id">) }))),
    onError
  );
}

export function listenGrades(
  schoolId: string,
  classId: string,
  subjectId: string,
  periodId: string,
  sequenceKey: string,
  onData: (grades: Grade[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "schools", schoolId, "grades"),
    where("classId", "==", classId),
    where("subjectId", "==", subjectId),
    where("periodId", "==", periodId),
    where("sequenceKey", "==", sequenceKey)
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Grade, "id">) }))),
    onError
  );
}

export function listenClassBulletins(
  schoolId: string,
  classId: string,
  periodId: string,
  onData: (bulletins: Bulletin[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "schools", schoolId, "bulletins"),
    where("classId", "==", classId),
    where("periodId", "==", periodId)
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Bulletin, "id">) }))),
    onError
  );
}

/** `suffix` : « _seq1 » pour un bulletin de séquence, vide pour le trimestre. */
export async function getClassBulletin(schoolId: string, classId: string, periodId: string, suffix = "") {
  const snap = await getDoc(doc(db, "schools", schoolId, "classBulletins", `${classId}_${periodId}${suffix}`));
  return snap.exists() ? (snap.data() as { pdfStoragePath?: string; studentCount: number }) : null;
}

/** Version temps réel de `getClassBulletin` — permet à un écran de retrouver un jeu de bulletins
 * déjà confirmé (ex. après rechargement de page) sans avoir à rappeler `computeClassResults`. */
export function listenClassBulletin(
  schoolId: string,
  classId: string,
  periodId: string,
  suffix: string,
  onData: (bulletin: { pdfStoragePath?: string; studentCount: number } | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, "schools", schoolId, "classBulletins", `${classId}_${periodId}${suffix}`),
    (snap) => onData(snap.exists() ? (snap.data() as { pdfStoragePath?: string; studentCount: number }) : null),
    onError
  );
}

export interface AbsenceHoursDoc {
  studentId: string;
  justifiees: number;
  nonJustifiees: number;
}

/** Heures d'absence d'une classe pour une séquence (une entrée par élève déjà saisi). */
export function listenAbsenceHours(
  schoolId: string,
  classId: string,
  periodId: string,
  sequenceKey: string,
  onData: (docs: AbsenceHoursDoc[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, "schools", schoolId, "absenceHours"),
    where("classId", "==", classId),
    where("periodId", "==", periodId),
    where("sequenceKey", "==", sequenceKey)
  );
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => d.data() as AbsenceHoursDoc)), onError);
}

/** Génère à l'avance l'ID du futur élève, sans écriture (section 7.1) — nécessaire pour le
 * chemin Storage des pièces jointes avant que `registerStudent` n'existe côté serveur. */
export function generatePendingStudentId(schoolId: string): string {
  return doc(collection(db, "schools", schoolId, "students")).id;
}

/** Module Correction de notes (nouveau 2026-09-04) — lecture directe temps réel, filtrée
 * automatiquement par les règles de sécurité : un admin école voit toutes les demandes de
 * l'école, un enseignant seulement les siennes (mêmes règles que `listGradeCorrectionRequests`,
 * sans repasser par la Cloud Function à chaque rafraîchissement). */
export function listenGradeCorrectionRequests(
  schoolId: string,
  onData: (requests: GradeCorrectionRequest[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, "schools", schoolId, "gradeCorrectionRequests"), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeCorrectionRequest, "id">) }))),
    onError
  );
}

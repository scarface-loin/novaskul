import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";
import type { LeadStatus } from "./leads";

/**
 * Wrappers typés du module Superadmin (section 5 de FRONTEND-INTEGRATION-GUIDE.md). `schoolId`
 * n'est jamais implicite côté backend — toujours le transmettre explicitement (section 11).
 */

export type SchoolType = "primaire" | "secondaire" | "superieur";
export type SchoolStatus = "active" | "suspendu";

export interface MinistryHeader {
  ministere_fr: string;
  ministere_en: string;
  sigle: string;
  delegationRegionale_fr: string;
  delegationRegionale_en: string;
  delegationDepartementale_fr: string;
  delegationDepartementale_en: string;
}

export interface SchoolListItem {
  schoolId: string;
  name: string;
  type: SchoolType;
  status: SchoolStatus;
  adminEmail: string;
  academicYear: string;
  maxStudents: number;
  currentStudentCount: number;
  quotaUsagePercent: number;
  createdAt: string;
}

export interface ListSchoolsResult {
  schools: SchoolListItem[];
  totals: {
    schoolCount: number;
    activeCount: number;
    suspendedCount: number;
    totalStudents: number;
  };
}

export interface CreateSchoolInput {
  name: string;
  type: SchoolType;
  code: string;
  address?: string;
  phone?: string;
  maxStudents: number;
  academicYear: string;
  adminEmail: string;
  adminPassword?: string;
  ministryHeader?: Partial<MinistryHeader>;
}

export interface CreateSchoolResult {
  schoolId: string;
  adminEmail: string;
  /** Présent seulement si `adminPassword` non fourni — à afficher une seule fois, jamais stocké. */
  temporaryPassword?: string;
}

export const listSchools = () => httpsCallable<Record<string, never>, ListSchoolsResult>(functions, "listSchools")({});

export const createSchool = (input: CreateSchoolInput) =>
  httpsCallable<CreateSchoolInput, CreateSchoolResult>(functions, "createSchool")(input);

export const updateSchoolQuota = (input: { schoolId: string; maxStudents: number }) =>
  httpsCallable<typeof input, { schoolId: string; maxStudents: number }>(functions, "updateSchoolQuota")(input);

export const setSchoolAdminPassword = (input: { schoolId: string; newPassword: string }) =>
  httpsCallable<typeof input, { schoolId: string; success: true }>(functions, "setSchoolAdminPassword")(input);

export const toggleSchoolStatus = (input: { schoolId: string; status: SchoolStatus }) =>
  httpsCallable<typeof input, { schoolId: string; status: SchoolStatus }>(functions, "toggleSchoolStatus")(input);

export const setSchoolLogo = (input: { schoolId: string; storagePath: string }) =>
  httpsCallable<typeof input, { schoolId: string; logoStoragePath: string; logoUrl: string }>(
    functions,
    "setSchoolLogo"
  )(input);

export interface UpdateLeadInput {
  leadId: string;
  status?: LeadStatus;
  note?: string;
  convertedSchoolId?: string;
}

/** Met à jour un prospect (`/leads/{leadId}`) : statut, note interne ou établissement créé. */
export const updateLead = (input: UpdateLeadInput) =>
  httpsCallable<UpdateLeadInput, { ok: true }>(functions, "updateLead")(input);

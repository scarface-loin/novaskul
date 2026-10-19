import { backend } from "./api";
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

export const listSchools = () => backend.callable<Record<string, never>, ListSchoolsResult>("listSchools")({});

export const createSchool = (input: CreateSchoolInput) =>
  backend.callable<CreateSchoolInput, CreateSchoolResult>("createSchool")(input);

export const updateSchoolQuota = (input: { schoolId: string; maxStudents: number }) =>
  backend.callable<typeof input, { schoolId: string; maxStudents: number }>("updateSchoolQuota")(input);

export const setSchoolAdminPassword = (input: { schoolId: string; newPassword: string }) =>
  backend.callable<typeof input, { schoolId: string; success: true }>("setSchoolAdminPassword")(input);

export const toggleSchoolStatus = (input: { schoolId: string; status: SchoolStatus }) =>
  backend.callable<typeof input, { schoolId: string; status: SchoolStatus }>("toggleSchoolStatus")(input);

export const setSchoolLogo = (input: { schoolId: string; storagePath: string }) =>
  backend.callable<typeof input, { schoolId: string; logoStoragePath: string; logoUrl: string }>("setSchoolLogo")(input);

export interface UpdateLeadInput {
  leadId: string;
  status?: LeadStatus;
  note?: string;
  convertedSchoolId?: string;
}

/** Met à jour un prospect (`/leads/{leadId}`) : statut, note interne ou établissement créé. */
export const updateLead = (input: UpdateLeadInput) =>
  backend.callable<UpdateLeadInput, { ok: true }>("updateLead")(input);

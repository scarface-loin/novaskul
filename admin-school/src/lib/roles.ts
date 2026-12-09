/** Rôles d'établissement acceptés par cette app (section 2.2 de FRONTEND-INTEGRATION-GUIDE.md).
 * Une seule liste : le type `SchoolRole` et la garde de connexion en dérivent. */
export const SCHOOL_ROLES = ["admin_ecole", "censeur", "surveillant_general", "enseignant", "secretaire"] as const;

export type SchoolRole = (typeof SCHOOL_ROLES)[number];

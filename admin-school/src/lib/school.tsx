import { createContext, useContext } from "react";
import type { SchoolRole } from "./auth";
import type { School } from "./types";

/** Établissement courant, écouté une seule fois par `Layout` et partagé avec les pages. */
export const SchoolContext = createContext<School | null>(null);

export function useSchool(): School | null {
  return useContext(SchoolContext);
}

export const ROLE_LABELS: Record<SchoolRole, string> = {
  admin_ecole: "Chef d'établissement",
  censeur: "Censeur",
  surveillant_general: "Surveillant général",
  secretaire: "Secrétaire pédagogique",
  enseignant: "Enseignant",
};

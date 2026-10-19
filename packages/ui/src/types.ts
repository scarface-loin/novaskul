export type Role = "superadmin" | "admin_ecole" | "censeur" | "surveillant_general" | "enseignant";

export interface AuthClaims {
  role: Role;
  schoolId?: string;
}

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  /** Élément secondaire regroupé dans le menu "Plus" sur mobile (section 4). */
  overflow?: boolean;
  /** Compteur de nouveautés : pastille affichée dans Sidebar et Drawer quand > 0. */
  badge?: number;
  /** Actif seulement sur l'adresse exacte (pas sur ses sous-pages). */
  end?: boolean;
}

/**
 * Codes d'erreur des Cloud Functions (section 10 de FRONTEND-INTEGRATION-GUIDE.md),
 * préfixés `functions/` côté SDK Firebase.
 */
export type CallableErrorCode =
  | "unauthenticated"
  | "permission-denied"
  | "invalid-argument"
  | "not-found"
  | "failed-precondition"
  | "internal"
  | string;

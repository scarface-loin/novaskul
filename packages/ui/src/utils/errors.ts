import type { FirebaseError } from "firebase/app";
import type { CallableErrorCode } from "../types";

export type CallableErrorTreatment =
  | "redirect-login"
  | "fullscreen"
  | "field"
  | "banner-retry"
  | "banner";

export interface ClassifiedCallableError {
  code: CallableErrorCode;
  /** Déjà en français, affichable tel quel (section 10 de FRONTEND-INTEGRATION-GUIDE.md). */
  message: string;
  treatment: CallableErrorTreatment;
}

const DEFAULT_MESSAGE = "Une erreur est survenue. Merci de réessayer.";

/**
 * Traduit une erreur de `httpsCallable` en directive d'affichage, suivant le tableau de la
 * section 10 de FRONTEND-INTEGRATION-GUIDE.md et la section 9 de FRONTEND-UX-RESPONSIVE-GUIDE.md.
 * Ne réécrit jamais `err.message` (déjà rédigé côté serveur pour être affiché tel quel).
 */
export function classifyCallableError(error: unknown): ClassifiedCallableError {
  const err = error as Partial<FirebaseError> | undefined;
  const rawCode = err?.code ?? "";
  const code = rawCode.startsWith("functions/") ? rawCode.slice("functions/".length) : rawCode;
  const message = err?.message || DEFAULT_MESSAGE;

  switch (code) {
    case "unauthenticated":
      return { code, message, treatment: "redirect-login" };
    case "permission-denied":
      return { code, message, treatment: "fullscreen" };
    case "invalid-argument":
      return { code, message, treatment: "field" };
    case "not-found":
      return { code, message, treatment: "banner" };
    case "failed-precondition":
      return { code, message, treatment: "banner" };
    case "internal":
      return { code, message, treatment: "banner-retry" };
    default:
      return { code: code || "unknown", message, treatment: "banner-retry" };
  }
}

/**
 * Erreurs Firebase Auth au login — `auth/user-disabled` doit afficher un message dédié
 * établissement suspendu plutôt que l'erreur générique de mot de passe incorrect (section 2.3).
 */
export function classifyAuthError(error: unknown): string {
  const err = error as Partial<FirebaseError> | undefined;
  switch (err?.code) {
    case "auth/user-disabled":
      return "Cet établissement a été suspendu, contactez votre fournisseur.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Identifiants incorrects. Vérifiez votre email et votre mot de passe.";
    case "auth/too-many-requests":
      return "Trop de tentatives. Merci de réessayer dans quelques minutes.";
    case "auth/network-request-failed":
      return "Connexion impossible. Vérifiez votre réseau et réessayez.";
    default:
      return "Connexion impossible. Merci de réessayer.";
  }
}

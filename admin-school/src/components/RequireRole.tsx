import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth, type SchoolRole } from "../lib/auth";

/** Restreint une route à un sous-rôle précis au sein de l'app (ex. `/eleves` = admin_ecole seul),
 * ou à plusieurs rôles pour un écran partagé (ex. `/corrections`, adapté en interne au rôle). */
export function RequireRole({ role, children }: { role: SchoolRole | SchoolRole[]; children: ReactNode }) {
  const { role: currentRole } = useAuth();
  const allowed = Array.isArray(role) ? role.includes(currentRole as SchoolRole) : currentRole === role;
  if (!allowed) {
    return <Navigate to={currentRole === "enseignant" ? "/mes-classes" : "/tableau-de-bord"} replace />;
  }
  return <>{children}</>;
}

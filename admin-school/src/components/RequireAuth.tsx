import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Spinner, FullScreenMessage, AlertTriangleIcon } from "@nova-school/ui";
import { useAuth, type SchoolRole } from "../lib/auth";

const SCHOOL_ROLES: SchoolRole[] = ["admin_ecole", "censeur", "surveillant_general", "enseignant"];

/** Réserve l'app aux comptes de l'établissement (direction, censeur, surveillant général, enseignant). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, role, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-neutral-400">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!user) return <Navigate to="/connexion" replace />;

  if (!role || !SCHOOL_ROLES.includes(role)) {
    return (
      <FullScreenMessage
        icon={<AlertTriangleIcon className="h-10 w-10" />}
        title="Accès refusé"
        message="Ce compte n'a pas les droits nécessaires pour accéder à cette application."
      />
    );
  }

  return <>{children}</>;
}

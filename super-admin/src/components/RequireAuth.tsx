import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Spinner, FullScreenMessage, AlertTriangleIcon } from "@nova-school/ui";
import { useAuth } from "../lib/auth";

/** Réserve l'app aux comptes `superadmin` — un `admin_ecole`/`enseignant` ne doit jamais entrer ici. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isSuperadmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-neutral-400">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!user) return <Navigate to="/connexion" replace />;

  if (!isSuperadmin) {
    return (
      <FullScreenMessage
        icon={<AlertTriangleIcon className="h-10 w-10" />}
        title="Accès refusé"
        message="Ce compte n'a pas les droits superadmin nécessaires pour accéder à cette application."
      />
    );
  }

  return <>{children}</>;
}

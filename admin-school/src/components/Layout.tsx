import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppShell, Button, LogOutIcon, NovaMark } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { listenSchool } from "../lib/firestore";
import type { School } from "../lib/types";
import { getNavItems } from "./nav";

const titles: Record<string, string> = {
  "/tableau-de-bord": "Tableau de bord",
  "/eleves": "Élèves",
  "/eleves/nouveau": "Inscrire un élève",
  "/paiements": "Paiements",
  "/bulletins": "Bulletins",
  "/classes": "Classes",
  "/enseignants": "Enseignants",
  "/comptabilite": "Comptabilité",
  "/parametres-bulletin": "Paramètres bulletin",
  "/mes-classes": "Mes classes",
  "/scanner": "Scanner une fiche",
  "/notes": "Notes",
  "/profil": "Profil",
};

export function Layout() {
  const { user, role, schoolId, signOut } = useAuth();
  const location = useLocation();
  const [schoolType, setSchoolType] = useState<School["type"] | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenSchool(schoolId, (school) => setSchoolType(school?.type ?? null), () => {});
  }, [schoolId]);

  const navItems = getNavItems(role, schoolType);
  const pageTitle =
    titles[location.pathname] ?? (location.pathname.startsWith("/paiements/") ? "Enregistrer un paiement" : "Nova School");

  return (
    <AppShell
      navItems={navItems}
      mobileNav="tabbar"
      pageTitle={pageTitle}
      sidebarHeader={
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-accent-300">
            <NovaMark className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-title text-white">Nova School</p>
            <p className="text-caption text-brand-200/80">{role === "enseignant" ? "Enseignant" : "Admin école"}</p>
          </div>
        </div>
      }
      sidebarFooter={
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-caption text-brand-200/80">{user?.email}</span>
          <Button
            variant="ghost"
            size="md"
            onClick={() => signOut()}
            aria-label="Se déconnecter"
            className="text-brand-200/80 hover:bg-white/10 hover:text-white"
          >
            <LogOutIcon className="h-5 w-5" />
          </Button>
        </div>
      }
    >
      <Outlet />
    </AppShell>
  );
}

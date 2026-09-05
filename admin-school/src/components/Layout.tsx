import { Outlet, useLocation } from "react-router-dom";
import { AppShell, Button, LogOutIcon } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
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
  const { user, role, signOut } = useAuth();
  const location = useLocation();
  const navItems = getNavItems(role);
  const pageTitle =
    titles[location.pathname] ?? (location.pathname.startsWith("/paiements/") ? "Enregistrer un paiement" : "Nova School");

  return (
    <AppShell
      navItems={navItems}
      mobileNav="tabbar"
      pageTitle={pageTitle}
      sidebarHeader={
        <div>
          <p className="text-title text-neutral-900">Nova School</p>
          <p className="text-caption text-neutral-500">{role === "enseignant" ? "Enseignant" : "Admin école"}</p>
        </div>
      }
      sidebarFooter={
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-caption text-neutral-500">{user?.email}</span>
          <Button variant="ghost" size="md" onClick={() => signOut()} aria-label="Se déconnecter">
            <LogOutIcon className="h-5 w-5" />
          </Button>
        </div>
      }
    >
      <Outlet />
    </AppShell>
  );
}

import { Outlet, useLocation } from "react-router-dom";
import { AppShell, Button, LogOutIcon } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { navItems } from "./nav";

const titles: Record<string, string> = {
  "/tableau-de-bord": "Tableau de bord",
  "/etablissements": "Établissements",
  "/etablissements/nouveau": "Nouvel établissement",
  "/profil": "Profil",
};

export function Layout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const pageTitle =
    titles[location.pathname] ?? (location.pathname.startsWith("/etablissements/") ? "Établissement" : "Nova School");

  return (
    <AppShell
      navItems={navItems}
      mobileNav="drawer"
      pageTitle={pageTitle}
      sidebarHeader={
        <div>
          <p className="text-title text-neutral-900">Nova School</p>
          <p className="text-caption text-neutral-500">Superadmin</p>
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

import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppShell, Button, LogOutIcon } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { countNewLeads } from "../lib/leads";
import { navItems } from "./nav";

const titles: Record<string, string> = {
  "/tableau-de-bord": "Tableau de bord",
  "/etablissements": "Établissements",
  "/etablissements/nouveau": "Nouvel établissement",
  "/prospects": "Prospects",
  "/profil": "Profil",
};

/** Contexte fourni aux pages via `<Outlet context>` (voir `useOutletContext`). */
export interface LayoutContext {
  /** Recompte les prospects « nouveau » (pastille de la navigation) après un changement de statut. */
  refreshNewLeads: () => void;
}

export function Layout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [newLeads, setNewLeads] = useState<number | undefined>(undefined);

  const refreshNewLeads = useCallback(() => {
    countNewLeads()
      .then(setNewLeads)
      .catch((err) => console.warn("Compteur de prospects indisponible", err));
  }, []);

  // Au montage et à chaque changement de page ; en cas d'échec, la pastille est simplement absente.
  useEffect(() => {
    refreshNewLeads();
  }, [location.pathname, refreshNewLeads]);

  const items = useMemo(
    () => navItems.map((item) => (item.key === "prospects" ? { ...item, badge: newLeads } : item)),
    [newLeads]
  );
  const outletContext = useMemo<LayoutContext>(() => ({ refreshNewLeads }), [refreshNewLeads]);
  const pageTitle =
    titles[location.pathname] ?? (location.pathname.startsWith("/etablissements/") ? "Établissement" : "Nova School");

  return (
    <AppShell
      navItems={items}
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
      <Outlet context={outletContext} />
    </AppShell>
  );
}

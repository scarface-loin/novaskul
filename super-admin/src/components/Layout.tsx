import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppShell, LogOutIcon, Logo } from "@nova-school/ui";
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
    titles[location.pathname] ?? (location.pathname.startsWith("/etablissements/") ? "Établissement" : "Novaskul");

  useEffect(() => {
    document.title = `${pageTitle} · Novaskul`;
  }, [pageTitle]);

  const userBlock = (
    <div className="flex items-center justify-between gap-2">
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-neutral-900">{user?.email}</span>
        <span className="block text-caption text-neutral-500">Super-admin</span>
      </span>
      <button
        type="button"
        onClick={() => signOut()}
        aria-label="Se déconnecter"
        className="flex h-touch w-touch shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <LogOutIcon className="h-5 w-5" />
      </button>
    </div>
  );

  return (
    <AppShell
      navItems={items}
      mobileNav="drawer"
      pageTitle={pageTitle}
      sidebarHeader={<Logo size={30} subtitle="Super-admin" />}
      drawerHeader={<Logo size={28} subtitle="Super-admin" />}
      sidebarFooter={userBlock}
      drawerFooter={userBlock}
    >
      <Outlet context={outletContext} />
    </AppShell>
  );
}

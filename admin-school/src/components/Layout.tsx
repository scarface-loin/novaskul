import { Suspense, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { AppShell, LogOutIcon, Logo, SpacesIcon, Spinner, navToneClasses } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { ESPACES, espaceHome, espacesForRole, navForEspace, routeMeta } from "../lib/espaces";
import { listenSchool } from "../lib/firestore";
import { ROLE_LABELS, SchoolContext } from "../lib/school";
import type { School } from "../lib/types";
import { EspaceSwitcher } from "./EspaceSwitcher";

function UserBlock() {
  const { user, role, signOut } = useAuth();
  const initial = user?.email?.[0]?.toUpperCase() ?? "?";
  return (
    <div className="flex items-center gap-3">
      <Link
        to="/profil"
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 -m-1 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-body font-semibold text-brand-800">
          {initial}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-body font-medium text-neutral-900">{user?.email}</span>
          <span className="block truncate text-caption text-neutral-500">{role ? ROLE_LABELS[role] : ""}</span>
        </span>
      </Link>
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
}

export function Layout() {
  const { role, schoolId } = useAuth();
  const { pathname } = useLocation();
  const [school, setSchool] = useState<School | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenSchool(schoolId, setSchool, () => {});
  }, [schoolId]);

  const schoolType = school?.type ?? null;
  const meta = routeMeta(pathname);
  const espaces = espacesForRole(role);
  // Un rôle à espace unique (enseignant) est toujours « dans » cet espace, même sur son profil.
  const espace = meta?.espace ?? (espaces.length === 1 ? espaces[0] : null);
  const def = espace ? ESPACES[espace] : null;
  const navItems = espace ? navForEspace(espace, role, schoolType) : [];
  const pageTitle = meta?.title ?? "Novaskul";
  // Hors de tout espace (accueil, profil), la barre mobile propose les espaces eux-mêmes.
  const mobileTabs =
    espace === null && espaces.length > 1
      ? espaces.map((key) => {
          const d = ESPACES[key];
          return { key, label: d.shortLabel, href: espaceHome(key, role, schoolType), icon: <d.Icon /> };
        })
      : undefined;

  useEffect(() => {
    document.title = `${pageTitle} · Novaskul`;
  }, [pageTitle]);

  const switcher = (
    <EspaceSwitcher
      espaces={espaces}
      current={espace}
      role={role}
      schoolType={schoolType}
      onLauncher={pathname === "/espaces"}
    />
  );

  // Mobile : pastille de l'espace courant avant le titre ; elle ramène au lanceur.
  const leading =
    espaces.length > 1 ? (
      <Link
        to="/espaces"
        aria-label="Tous les espaces"
        className={[
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 lg:hidden",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
          def ? navToneClasses[def.tone].tile : "bg-white text-neutral-600 ring-neutral-200",
        ].join(" ")}
      >
        {def ? <def.Icon className="h-5 w-5" /> : <SpacesIcon className="h-5 w-5" />}
      </Link>
    ) : (
      <span className="lg:hidden">
        <Logo size={26} />
      </span>
    );

  return (
    <SchoolContext.Provider value={school}>
      <AppShell
        navItems={navItems}
        mobileNav="tabbar"
        tone={def?.tone ?? "brand"}
        mobileTabs={mobileTabs}
        pageTitle={pageTitle}
        topBarLeading={leading}
        navSection={switcher}
        navTitle={def && navItems.length > 0 ? def.label : undefined}
        sidebarHeader={<Logo size={30} subtitle={school?.name} />}
        sidebarFooter={<UserBlock />}
        drawerHeader={<Logo size={28} subtitle={school?.name} />}
        drawerFooter={<UserBlock />}
      >
        {/* Les pages sont chargées à la demande (voir App.tsx). */}
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center text-neutral-400" role="status" aria-label="Chargement">
              <Spinner className="h-7 w-7" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </AppShell>
    </SchoolContext.Provider>
  );
}

import { type ReactNode, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import type { NavItem } from "../types";
import { Sidebar } from "./Sidebar";
import { MobileTabBar } from "./MobileTabBar";
import { Drawer } from "./Drawer";
import { OfflineIndicator } from "./OfflineIndicator";
import type { NavTone } from "./navTone";

export interface AppShellProps {
  /** Navigation complète (sidebar desktop + tiroir « Plus » mobile). */
  navItems: NavItem[];
  /** `tabbar` (admin-school, section 4) ou `drawer` (super-admin, usage plus ponctuel). */
  mobileNav: "tabbar" | "drawer";
  sidebarHeader?: ReactNode;
  sidebarFooter?: ReactNode;
  /** Bloc placé avant les liens, dans la sidebar et dans le tiroir (ex. sélecteur d'espaces). */
  navSection?: ReactNode;
  /** Titre au-dessus des liens (ex. nom de l'espace courant). */
  navTitle?: string;
  /** En-tête et pied du tiroir mobile (par défaut : le titre du tiroir). */
  drawerHeader?: ReactNode;
  drawerFooter?: ReactNode;
  /** Onglets mobiles à la place des liens (ex. la liste des espaces sur la page d'accueil). */
  mobileTabs?: NavItem[];
  /** Teinte de l'élément actif : celle de l'espace courant. */
  tone?: NavTone;
  pageTitle: string;
  /** Élément avant le titre dans la barre du haut (ex. pastille de l'espace sur mobile). */
  topBarLeading?: ReactNode;
  topBarActions?: ReactNode;
  children: ReactNode;
}

/**
 * Coquille commune : sidebar fixe (PC, >=1024px) qui se replie en barre d'onglets ou tiroir
 * (mobile), suivant la section 4 de FRONTEND-UX-RESPONSIVE-GUIDE.md.
 */
export function AppShell({
  navItems,
  mobileNav,
  sidebarHeader,
  sidebarFooter,
  navSection,
  navTitle,
  drawerHeader,
  drawerFooter,
  tone = "brand",
  mobileTabs,
  pageTitle,
  topBarLeading,
  topBarActions,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  // Tout changement de page referme le tiroir, y compris via un lien du `navSection`.
  useEffect(() => setDrawerOpen(false), [pathname]);

  const primaryTabs = mobileNav === "tabbar" ? (mobileTabs ?? navItems.filter((i) => !i.overflow)) : [];
  const overflowItems = mobileNav === "tabbar" ? navItems.filter((i) => i.overflow) : navItems;
  const hasDrawerContent = overflowItems.length > 0 || navSection !== undefined || drawerFooter !== undefined;

  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar
        items={navItems}
        header={sidebarHeader}
        footer={sidebarFooter}
        section={navSection}
        itemsTitle={navTitle}
        tone={tone}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <OfflineIndicator />
        <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-3 border-b border-neutral-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            {mobileNav === "drawer" && (
              <button
                type="button"
                aria-label="Ouvrir le menu"
                onClick={() => setDrawerOpen(true)}
                className="flex h-touch w-touch shrink-0 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
            )}
            {topBarLeading}
            <h1 className="truncate text-title text-neutral-900">{pageTitle}</h1>
          </div>
          {topBarActions}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-lg pb-28 lg:px-8 lg:py-xl lg:pb-10">{children}</main>
      </div>

      {mobileNav === "tabbar" && (
        <MobileTabBar
          items={primaryTabs}
          tone={tone}
          onMoreClick={hasDrawerContent ? () => setDrawerOpen(true) : undefined}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        items={overflowItems}
        header={drawerHeader}
        section={navSection}
        footer={drawerFooter}
        itemsTitle={navTitle}
        tone={tone}
        title={mobileNav === "tabbar" ? "Plus" : "Menu"}
      />
    </div>
  );
}

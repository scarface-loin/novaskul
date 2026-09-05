import { type ReactNode, useState } from "react";
import type { NavItem } from "../types";
import { Sidebar } from "./Sidebar";
import { MobileTabBar } from "./MobileTabBar";
import { Drawer } from "./Drawer";
import { OfflineIndicator } from "./OfflineIndicator";

export interface AppShellProps {
  /** Navigation complète (sidebar desktop + tiroir "Plus" mobile). */
  navItems: NavItem[];
  /** `tabbar` (admin-school, section 4) ou `drawer` (super-admin, usage plus ponctuel). */
  mobileNav: "tabbar" | "drawer";
  sidebarHeader?: ReactNode;
  sidebarFooter?: ReactNode;
  pageTitle: string;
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
  pageTitle,
  topBarActions,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const primaryTabs = mobileNav === "tabbar" ? navItems.filter((i) => !i.overflow) : [];
  const overflowItems = mobileNav === "tabbar" ? navItems.filter((i) => i.overflow) : navItems;

  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar items={navItems} header={sidebarHeader} footer={sidebarFooter} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <OfflineIndicator />
        <header className="sticky top-0 z-30 flex min-h-touch items-center justify-between gap-3 border-b border-neutral-200 bg-white/90 px-4 shadow-[inset_0_-2px_0_0_var(--tw-shadow-color)] shadow-brand-100 backdrop-blur lg:px-8">
          <div className="flex items-center gap-2">
            {mobileNav === "drawer" && (
              <button
                type="button"
                aria-label="Ouvrir le menu"
                onClick={() => setDrawerOpen(true)}
                className="flex h-touch w-touch items-center justify-center rounded text-neutral-600 hover:bg-neutral-100 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                ☰
              </button>
            )}
            <h1 className="text-title text-neutral-900">{pageTitle}</h1>
          </div>
          {topBarActions}
        </header>

        <main className="flex-1 px-4 py-lg pb-24 lg:px-8 lg:pb-8">{children}</main>
      </div>

      {mobileNav === "tabbar" && (
        <MobileTabBar items={primaryTabs} onMoreClick={overflowItems.length ? () => setDrawerOpen(true) : undefined} />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        items={overflowItems}
        title={mobileNav === "tabbar" ? "Plus" : "Menu"}
      />
    </div>
  );
}

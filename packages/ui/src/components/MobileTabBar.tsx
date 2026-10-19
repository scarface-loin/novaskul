import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";
import { navToneClasses, type NavTone } from "./navTone";

export interface MobileTabBarProps {
  /** 4 icônes maximum (section 4) — les autres passent dans le menu « Plus ». */
  items: NavItem[];
  onMoreClick?: () => void;
  moreLabel?: string;
  tone?: NavTone;
}

/**
 * Barre d'onglets fixe en bas pour `admin-school/` (usage quotidien, va-et-vient constant) —
 * section 4. `super-admin/` utilise plutôt un tiroir (voir Drawer.tsx).
 */
export function MobileTabBar({ items, onMoreClick, moreLabel = "Plus", tone = "brand" }: MobileTabBarProps) {
  const t = navToneClasses[tone];
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Navigation de l'espace"
    >
      {items.map((item) => (
        <NavLink
          key={item.key}
          to={item.href}
          end={item.end}
          className={({ isActive }) =>
            [
              "flex min-h-touch min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-2 text-caption font-medium",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600",
              isActive ? t.tab : "text-neutral-500",
            ].join(" ")
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  isActive ? t.tabIcon : "text-neutral-500",
                ].join(" ")}
              >
                <span className="h-5 w-5">{item.icon}</span>
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
      {onMoreClick && (
        <button
          type="button"
          onClick={onMoreClick}
          className="flex min-h-touch flex-1 flex-col items-center justify-center gap-0.5 py-2 text-caption font-medium text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
        >
          <span className="flex h-7 w-11 items-center justify-center" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </span>
          {moreLabel}
        </button>
      )}
    </nav>
  );
}

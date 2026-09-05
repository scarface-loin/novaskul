import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";

export interface MobileTabBarProps {
  /** 4-5 icônes maximum (section 4) — les items en trop doivent être passés à `onMoreItems`. */
  items: NavItem[];
  onMoreClick?: () => void;
  moreLabel?: string;
}

/**
 * Barre d'onglets fixe en bas pour `admin-school/` (usage quotidien, va-et-vient constant) —
 * section 4. `super-admin/` utilise plutôt un tiroir (voir Drawer.tsx).
 */
export function MobileTabBar({ items, onMoreClick, moreLabel = "Plus" }: MobileTabBarProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Navigation principale"
    >
      {items.map((item) => (
        <NavLink
          key={item.key}
          to={item.href}
          className={({ isActive }) =>
            [
              "flex min-h-touch flex-1 flex-col items-center justify-center gap-0.5 py-2 text-caption font-medium",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
              isActive ? "text-brand-700" : "text-neutral-500",
            ].join(" ")
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  "flex h-7 w-9 items-center justify-center rounded-full transition-colors",
                  isActive ? "bg-brand-50 text-brand-600" : "text-neutral-500",
                ].join(" ")}
              >
                <span className="h-5 w-5">{item.icon}</span>
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
      {onMoreClick && (
        <button
          type="button"
          onClick={onMoreClick}
          className="flex min-h-touch flex-1 flex-col items-center justify-center gap-0.5 py-2 text-caption text-neutral-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500"
        >
          <span className="h-6 w-6" aria-hidden="true">
            •••
          </span>
          {moreLabel}
        </button>
      )}
    </nav>
  );
}

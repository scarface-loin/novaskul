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
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      aria-label="Navigation principale"
    >
      {items.map((item) => (
        <NavLink
          key={item.key}
          to={item.href}
          className={({ isActive }) =>
            [
              "flex min-h-touch flex-1 flex-col items-center justify-center gap-0.5 py-2 text-caption",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500",
              isActive ? "text-brand-700" : "text-neutral-500",
            ].join(" ")
          }
        >
          <span className="h-6 w-6">{item.icon}</span>
          {item.label}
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

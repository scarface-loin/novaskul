import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
  header?: ReactNode;
  footer?: ReactNode;
  title?: string;
}

/**
 * Menu tiroir/hamburger — suffisant pour `super-admin/` sur mobile (usage plus ponctuel, moins
 * de sections, section 4). Aussi réutilisé pour le menu "Plus" de `admin-school/`.
 */
export function Drawer({ open, onClose, items, header, footer, title = "Menu" }: DrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-neutral-900/40" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-neutral-200 p-lg">
          {header ?? <span className="text-title text-neutral-900">{title}</span>}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="flex h-touch w-touch items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            ✕
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-md">
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.key}>
                <NavLink
                  to={item.href}
                  onClick={onClose}
                  className={({ isActive }) =>
                    [
                      "flex min-h-touch items-center gap-3 rounded px-3 text-body font-medium",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                      isActive ? "bg-brand-50 text-brand-700" : "text-neutral-600 hover:bg-neutral-100",
                    ].join(" ")
                  }
                >
                  <span className="h-5 w-5 shrink-0">{item.icon}</span>
                  {item.label}
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="ml-auto rounded-full bg-brand-600 px-2 text-caption text-white">
                      {item.badge > 99 ? "99+" : item.badge}
                      <span className="sr-only"> nouveaux</span>
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {footer && <div className="border-t border-neutral-200 p-lg">{footer}</div>}
      </div>
    </div>
  );
}

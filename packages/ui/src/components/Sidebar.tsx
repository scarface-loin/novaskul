import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";
import { navToneClasses, type NavTone } from "./navTone";

export interface SidebarProps {
  items: NavItem[];
  header?: ReactNode;
  footer?: ReactNode;
  /** Bloc entre l'en-tête et la navigation (ex. sélecteur d'espaces de `admin-school`). */
  section?: ReactNode;
  /** Titre affiché au-dessus des liens (ex. nom de l'espace courant). */
  itemsTitle?: string;
  tone?: NavTone;
}

/**
 * Sidebar fixe à gauche — écrans desktop (>=1024px, section 4). Fond blanc (direction « claire
 * et premium » de Novaskul) ; l'élément actif prend la teinte de l'espace courant.
 */
export function Sidebar({ items, header, footer, section, itemsTitle, tone = "brand" }: SidebarProps) {
  const t = navToneClasses[tone];
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-neutral-200 bg-white lg:flex">
      {header && <div className="px-lg pb-md pt-lg">{header}</div>}
      <nav className="flex-1 overflow-y-auto px-md pb-md" aria-label="Navigation principale">
        {section}
        {itemsTitle && (
          <p className="px-3 pb-1.5 pt-md text-caption font-semibold uppercase tracking-wider text-neutral-400">
            {itemsTitle}
          </p>
        )}
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => (
            <li key={item.key}>
              <NavLink
                to={item.href}
                end={item.end}
                className={({ isActive }) =>
                  [
                    "flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-body font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                    isActive ? t.active : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900",
                  ].join(" ")
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`h-5 w-5 shrink-0 ${isActive ? t.icon : "text-neutral-400"}`}>{item.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="ml-auto rounded-full bg-brand-700 px-2 text-caption text-white">
                        {item.badge > 99 ? "99+" : item.badge}
                        <span className="sr-only"> nouveaux</span>
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {footer && <div className="border-t border-neutral-200 p-lg">{footer}</div>}
    </aside>
  );
}

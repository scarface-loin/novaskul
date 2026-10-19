import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";

export interface SidebarProps {
  items: NavItem[];
  header?: ReactNode;
  footer?: ReactNode;
}

/**
 * Sidebar fixe à gauche, sections regroupées par rôle — écrans desktop (>=1024px, section 4).
 * Fond dégradé "Nova" (violet cosmique -> turquoise aurore) : identité de marque forte pour le
 * portail, contraste élevé conservé (texte clair sur fond sombre) pour l'accessibilité.
 */
export function Sidebar({ items, header, footer }: SidebarProps) {
  return (
    <aside className="bg-nova-aurora fixed inset-y-0 left-0 hidden w-64 flex-col lg:flex">
      {header && <div className="border-b border-white/10 p-lg">{header}</div>}
      <nav className="flex-1 overflow-y-auto p-md">
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <li key={item.key}>
              <NavLink
                to={item.href}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-body font-medium transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400",
                    isActive
                      ? "bg-white/10 text-white shadow-sm ring-1 ring-inset ring-white/10"
                      : "text-brand-200/80 hover:bg-white/5 hover:text-white",
                  ].join(" ")
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={`h-5 w-5 shrink-0 ${isActive ? "text-accent-300" : ""}`}>{item.icon}</span>
                    {item.label}
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="ml-auto rounded-full bg-brand-600 px-2 text-caption text-white">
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
      {footer && <div className="border-t border-white/10 p-lg">{footer}</div>}
    </aside>
  );
}

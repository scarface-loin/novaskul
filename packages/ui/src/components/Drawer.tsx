import { type ReactNode, useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import type { NavItem } from "../types";
import { XIcon } from "./icons";
import { navToneClasses, type NavTone } from "./navTone";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
  header?: ReactNode;
  /** Bloc au-dessus des liens (ex. sélecteur d'espaces). */
  section?: ReactNode;
  footer?: ReactNode;
  title?: string;
  itemsTitle?: string;
  tone?: NavTone;
}

/**
 * Menu tiroir — suffisant pour `super-admin/` sur mobile (usage plus ponctuel, section 4). Aussi
 * réutilisé pour le menu « Plus » de `admin-school/`. Échap ou un clic sur le voile le ferment.
 */
export function Drawer({
  open,
  onClose,
  items,
  header,
  section,
  footer,
  title = "Menu",
  itemsTitle,
  tone = "brand",
}: DrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // Dernière version de `onClose` sans relancer l'effet : un parent qui passe une fonction
  // fléchée à chaque rendu ne doit pas redonner le focus au bouton « Fermer » à chaque fois.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const t = navToneClasses[tone];

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-neutral-900/40" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-80 max-w-[88vw] flex-col bg-white shadow-lg">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-lg py-md">
          {header ?? <span className="text-title text-neutral-900">{title}</span>}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="flex h-touch w-touch shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-md">
          {section}
          {itemsTitle && items.length > 0 && (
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
                  onClick={onClose}
                  className={({ isActive }) =>
                    [
                      "flex min-h-touch items-center gap-3 rounded-lg px-3 text-body font-medium",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                      isActive ? t.active : "text-neutral-600 hover:bg-neutral-50",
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
      </div>
    </div>
  );
}

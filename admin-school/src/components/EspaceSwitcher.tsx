import { Link } from "react-router-dom";
import { SpacesIcon, navToneClasses } from "@nova-school/ui";
import { ESPACES, espaceHome, type EspaceKey } from "../lib/espaces";
import type { SchoolRole } from "../lib/auth";
import type { School } from "../lib/types";

interface EspaceSwitcherProps {
  espaces: EspaceKey[];
  current: EspaceKey | null;
  role: SchoolRole | null;
  schoolType: School["type"] | null;
  /** `true` sur la page d'accueil des espaces. */
  onLauncher: boolean;
}

/**
 * Liste des espaces en tête de la navigation, à la manière du rail de Canva : un clic ouvre
 * l'espace, l'espace courant est mis en avant avec sa couleur. Masqué quand le rôle n'a qu'un
 * espace (enseignant) : il n'y a alors rien à choisir.
 */
export function EspaceSwitcher({ espaces, current, role, schoolType, onLauncher }: EspaceSwitcherProps) {
  if (espaces.length < 2) return null;
  return (
    <div className="border-b border-neutral-100 pb-md">
      <p className="px-3 pb-1.5 text-caption font-semibold uppercase tracking-wider text-neutral-400">Espaces</p>
      <ul className="flex flex-col gap-0.5">
        <li>
          <Link
            to="/espaces"
            aria-current={onLauncher ? "page" : undefined}
            className={[
              "flex min-h-[40px] items-center gap-3 rounded-lg px-2 py-1.5 text-body font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
              onLauncher ? "bg-neutral-100 text-neutral-900" : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900",
            ].join(" ")}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-neutral-600 ring-1 ring-neutral-200">
              <SpacesIcon className="h-4 w-4" />
            </span>
            Accueil
          </Link>
        </li>
        {espaces.map((key) => {
          const def = ESPACES[key];
          const active = key === current;
          const tone = navToneClasses[def.tone];
          return (
            <li key={key}>
              <Link
                to={espaceHome(key, role, schoolType)}
                aria-current={active ? "true" : undefined}
                className={[
                  "flex min-h-[40px] items-center gap-3 rounded-lg px-2 py-1.5 text-body font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                  active ? tone.active : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900",
                ].join(" ")}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ring-1 ${tone.tile}`}>
                  <def.Icon className="h-4 w-4" />
                </span>
                {def.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

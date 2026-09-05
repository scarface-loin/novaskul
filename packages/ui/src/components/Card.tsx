import type { HTMLAttributes } from "react";

/**
 * Réservé aux endroits qui séparent vraiment de l'information (ex. résumé de classe) — pas de
 * carte générique partout, les listes denses restent en lignes simples sur mobile (section 12).
 */
export function Card({ className = "", children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-neutral-200 bg-white p-lg shadow-sm ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

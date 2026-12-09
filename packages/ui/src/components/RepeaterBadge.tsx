/**
 * Repère « R » d'un élève redoublant, placé juste après son nom dans les listes. Le mot complet
 * passe par `title` et `aria-label` : la lettre seule ne porte jamais l'information.
 */
export function RepeaterBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span
      title="Redoublant(e)"
      aria-label="Redoublant(e)"
      className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-100 px-1 align-middle text-[11px] font-bold leading-none text-brand-800"
    >
      R
    </span>
  );
}

import type { ButtonHTMLAttributes, ReactNode } from "react";

export interface FloatingActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
}

/**
 * Action la plus fréquente (inscrire un élève, enregistrer un paiement) toujours accessible,
 * jamais enterrée dans un sous-menu, sur mobile (section 4).
 */
export function FloatingActionButton({ icon, label, className = "", ...rest }: FloatingActionButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={[
        "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center",
        "rounded-full bg-brand-600 text-white shadow-lg transition active:scale-95",
        "motion-reduce:transition-none motion-reduce:active:scale-100 lg:hidden",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
        className,
      ].join(" ")}
      {...rest}
    >
      <span className="h-6 w-6">{icon}</span>
    </button>
  );
}

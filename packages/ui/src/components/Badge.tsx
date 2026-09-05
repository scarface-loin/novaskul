import type { ReactNode } from "react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "brand" | "accent";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-neutral-100 text-neutral-700",
  success: "bg-success-100 text-success-700",
  warning: "bg-warning-100 text-warning-700",
  danger: "bg-danger-100 text-danger-700",
  info: "bg-info-100 text-info-700",
  // Mise en avant de marque (ex. fonctionnalité récente, assistée par IA) — jamais pour un statut.
  brand: "bg-brand-100 text-brand-700",
  accent: "bg-accent-100 text-accent-700",
};

export interface BadgeProps {
  tone?: Tone;
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * Jamais la couleur seule pour porter une information (section 8/13) : toujours une
 * icône ou un mot en plus de la teinte.
 */
export function Badge({ tone = "neutral", icon, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-medium ${toneClasses[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}

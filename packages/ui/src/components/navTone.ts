/**
 * Teinte de la navigation : celle de l'espace courant (pédagogie = jade de la marque, finances =
 * cyan, pilotage = ambre, établissement = neutre), comme sur le site vitrine. Classes écrites en
 * entier pour que Tailwind les génère.
 */
export type NavTone = "brand" | "cyan" | "amber" | "neutral";

export const navToneClasses: Record<NavTone, { active: string; icon: string; tab: string; tabIcon: string; tile: string }> = {
  brand: {
    active: "bg-brand-50 text-brand-800",
    icon: "text-brand-600",
    tab: "text-brand-700",
    tabIcon: "bg-brand-50 text-brand-600",
    tile: "bg-brand-50 text-brand-700 ring-brand-100",
  },
  cyan: {
    active: "bg-cyan-50 text-cyan-900",
    icon: "text-cyan-700",
    tab: "text-cyan-800",
    tabIcon: "bg-cyan-50 text-cyan-700",
    tile: "bg-cyan-50 text-cyan-800 ring-cyan-100",
  },
  amber: {
    active: "bg-amber-50 text-amber-900",
    icon: "text-amber-700",
    tab: "text-amber-800",
    tabIcon: "bg-amber-50 text-amber-700",
    tile: "bg-amber-50 text-amber-700 ring-amber-100",
  },
  neutral: {
    active: "bg-neutral-100 text-neutral-900",
    icon: "text-neutral-700",
    tab: "text-neutral-900",
    tabIcon: "bg-neutral-100 text-neutral-800",
    tile: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  },
};

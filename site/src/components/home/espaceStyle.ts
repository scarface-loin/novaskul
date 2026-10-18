import type { IconName } from "../icons/paths";

/**
 * Icône et accent de chaque espace (tuile d'icône uniquement) : l'accent de marque reste le jade,
 * les deux autres teintes servent seulement à distinguer les espaces d'un coup d'œil.
 */
export const espaceStyle = {
  socle: { icon: "school", tile: "bg-neutral-100 text-neutral-700 ring-neutral-200" },
  pedagogie: { icon: "book", tile: "bg-jade-50 text-jade-700 ring-jade-100" },
  finances: { icon: "wallet", tile: "bg-cyan-50 text-cyan-800 ring-cyan-100" },
  pilotage: { icon: "chart", tile: "bg-amber-50 text-amber-700 ring-amber-100" },
} as const satisfies Record<string, { icon: IconName; tile: string }>;

/**
 * Icône de chaque fonctionnalité des pages espaces, dans l'ordre de `dict.espaces[id].features`
 * (un test garde les longueurs alignées entre les icônes et les deux langues).
 */
export const featureIcons = {
  pedagogie: ["clipboard", "scan", "file", "pencil", "book", "qr", "sliders"],
  finances: ["wallet", "receipt", "file", "clock", "calculator", "users", "chart"],
  pilotage: ["users", "clipboard", "clock", "trend", "chart", "dashboard"],
} as const satisfies Record<"pedagogie" | "finances" | "pilotage", readonly IconName[]>;

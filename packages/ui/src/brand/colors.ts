/**
 * Couleurs de marque Novaskul (spec vitrine §3) — chaînes TS pures, sans React ni dépendance,
 * pour être consommées aussi bien par le site Astro que par les scripts Node (voir `logo.ts`).
 * Doit rester synchronisé avec les gammes `jade` / `star` de `tailwind-preset.cjs`.
 */
export const JADE = {
  25: "#F6FEF9",
  50: "#ECFDF3",
  100: "#D1FADF",
  200: "#A6F4C5",
  300: "#6CE9A6",
  400: "#32D583",
  500: "#12B76A",
  600: "#039855",
  700: "#027A48",
  800: "#05603A",
  900: "#054F31",
} as const satisfies Record<25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>;

/** Étoile du logo : purement décorative, jamais porteuse d'information. */
export const STAR = "#F5B700";

/** Encre du titre de marque (wordmark « nova »). */
export const BRAND_INK = "#0F2A1E"; // = brand-950 du preset

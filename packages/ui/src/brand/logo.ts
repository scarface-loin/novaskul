import { JADE, STAR } from "./colors.ts";

export interface LogoIconOptions {
  /** Côté du SVG en pixels (défaut : 40). */
  size?: number;
  /** Titre accessible. Absent : l'icône est décorative (`aria-hidden`). */
  title?: string;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/**
 * Icône « espaces modulaires » de Novaskul : trois carrés jade (24×24, rayon 7) et une étoile à
 * quatre branches dans le quart haut-droit (spec vitrine §3). Retourne un SVG autonome, sans
 * dépendance à React, utilisable côté Astro comme dans un script Node (favicons).
 */
export function logoIconSvg(opts: LogoIconOptions = {}): string {
  const { size = 40, title } = opts;
  const a11y = title === undefined ? 'aria-hidden="true"' : 'role="img"';
  const titleTag = title === undefined ? "" : `<title>${escapeHtml(title)}</title>`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 56 56" fill="none" ${a11y}>`,
    titleTag,
    `<rect x="2" y="2" width="24" height="24" rx="7" fill="${JADE[500]}"/>`,
    `<rect x="2" y="30" width="24" height="24" rx="7" fill="${JADE[600]}"/>`,
    `<rect x="30" y="30" width="24" height="24" rx="7" fill="${JADE[300]}"/>`,
    `<path d="M42 2Q44 12 54 14Q44 16 42 26Q40 16 30 14Q40 12 42 2Z" fill="${STAR}"/>`,
    "</svg>",
  ].join("");
}

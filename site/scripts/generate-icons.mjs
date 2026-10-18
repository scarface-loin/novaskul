// Génère les icônes et l'image de partage du site depuis le logo Novaskul.
// Usage : `npm run icons --workspace site` (idempotent : les fichiers sont réécrits).
// Node ≥ 22.18 retire les types TypeScript tout seul, d'où l'import direct des `.ts` partagés.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { BRAND_INK, JADE } from "../../packages/ui/src/brand/colors.ts";
import { logoIconSvg } from "../../packages/ui/src/brand/logo.ts";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(siteRoot, "public");

// neutral-600 du preset Tailwind partagé.
const NEUTRAL_600 = "#475569";
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_FONT = "Inter, Segoe UI, Arial, sans-serif";
const OG_TAGLINE = "Gérez toute votre école. Ou juste les bulletins.";

async function write(name, data) {
  await writeFile(join(publicDir, name), data);
  console.log(`écrit : ${relative(siteRoot, join(publicDir, name))}`);
}

/**
 * Rend un SVG en PNG carré de `size` px, avec une densité élevée pour rester net. Avec `background`,
 * le fond transparent est aplati sur cette couleur (iOS remplirait sinon les coins en noir).
 */
function squarePng(svg, size, background) {
  const image = sharp(Buffer.from(svg), { density: 600 }).resize(size, size);
  return (background ? image.flatten({ background }) : image).png().toBuffer();
}

/** Image Open Graph 1200×630 : icône 200 px, mot-symbole « novaskul » 96 px et accroche FR. */
function ogSvg(iconSvg) {
  // On n'imbrique que le contenu de l'icône : le SVG parent fixe la taille et la position.
  const iconInner = iconSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const iconSize = 200;
  const iconX = 285; // le bloc icône + mot-symbole (≈ 620 px) est centré horizontalement
  const iconY = 154; // le bloc entier (icône + accroche) est centré verticalement
  const wordX = iconX + iconSize + 40;
  const wordBaseline = iconY + iconSize / 2 + 34; // centre optique de la ligne de 96 px
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">`,
    `<rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#ffffff"/>`,
    `<svg x="${iconX}" y="${iconY}" width="${iconSize}" height="${iconSize}" viewBox="0 0 56 56" fill="none">${iconInner}</svg>`,
    `<text x="${wordX}" y="${wordBaseline}" font-family="${OG_FONT}" font-size="96" font-weight="700" letter-spacing="-2"><tspan fill="${BRAND_INK}">nova</tspan><tspan fill="${JADE[600]}">skul</tspan></text>`,
    `<text x="${OG_WIDTH / 2}" y="464" text-anchor="middle" font-family="${OG_FONT}" font-size="44" fill="${NEUTRAL_600}">${OG_TAGLINE}</text>`,
    `</svg>`,
  ].join("\n");
}

const manifest = {
  name: "Novaskul",
  short_name: "Novaskul",
  theme_color: JADE[500],
  background_color: "#ffffff",
  display: "standalone",
  icons: [
    { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  ],
};

await mkdir(publicDir, { recursive: true });

const icon = logoIconSvg({ size: 56 });
await write("favicon.svg", icon);
await write("favicon-32.png", await squarePng(icon, 32));
await write("apple-touch-icon.png", await squarePng(icon, 180, "#ffffff"));
await write("icon-512.png", await squarePng(icon, 512));
await write(
  "og.png",
  await sharp(Buffer.from(ogSvg(icon)), { density: 144 })
    .resize(OG_WIDTH, OG_HEIGHT)
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer(),
);
await write("site.webmanifest", `${JSON.stringify(manifest, null, 2)}\n`);

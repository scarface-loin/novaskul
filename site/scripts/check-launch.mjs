// Contrôle avant lancement : liste tout ce qui reste à fournir ou à valider dans le code du site
// (spec §12). Parcourt `site/src/**/*.ts` et `site/src/**/*.astro` et signale :
//   - `À VALIDER`     : chiffre, durée ou texte à confirmer (commentaires `// À VALIDER : …`) ;
//   - `À COMPLÉTER`   : champ d'identité inconnu, écrit `[À COMPLÉTER : libellé]` (ou `[À COMPLÉTER]`) dans les pages
//                       légales (format lu par `LegalPage.astro`) ;
//   - `237000000000`  : le numéro WhatsApp fictif de `site/src/config/site.ts`.
// Code de sortie : 1 s'il reste au moins une occurrence, 0 sinon.
// Usage : `npm run check:launch --workspace site` ; un dossier à analyser peut être passé en
// argument (`node scripts/check-launch.mjs <dossier>`), par défaut `site/src`.
//
// Une citation du format dans un commentaire (`[À COMPLÉTER : …]`) ou le code qui l'analyse
// (expression régulière de `LegalPage.astro`) n'est pas un champ à compléter : seul un
// marqueur suivi d'un vrai libellé compte.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(siteRoot, "..");
const srcRoot = resolve(process.argv[2] ?? join(siteRoot, "src"));

const MARKERS = [
  { name: "À VALIDER", pattern: /À VALIDER/ },
  { name: "À COMPLÉTER", pattern: /\[À COMPLÉTER(?:\s*\]|\s*:\s*[^\]…\s])/ },
  { name: "237000000000", pattern: /237000000000/ },
];

const files = readdirSync(srcRoot, { recursive: true })
  .map(String)
  .filter((file) => file.endsWith(".ts") || file.endsWith(".astro"))
  .sort();

const found = [];
for (const file of files) {
  const lines = readFileSync(join(srcRoot, file), "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const marker of MARKERS) {
      if (marker.pattern.test(line)) {
        found.push({
          marker: marker.name,
          where: `${relative(repoRoot, join(srcRoot, file)).replaceAll("\\", "/")}:${index + 1}`,
          line: line.trim(),
        });
      }
    }
  });
}

if (found.length === 0) {
  console.log(`Contrôle avant lancement : rien à signaler (${files.length} fichiers analysés).`);
  process.exit(0);
}

for (const { marker, where, line } of found) console.log(`${where}  [${marker}]  ${line}`);

console.log("");
console.log(`${found.length} point(s) à traiter avant la mise en ligne :`);
for (const { name } of MARKERS) {
  const count = found.filter((entry) => entry.marker === name).length;
  if (count > 0) console.log(`  - ${name} : ${count}`);
}
process.exit(1);

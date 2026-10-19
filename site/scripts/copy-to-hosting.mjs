// Copie le build du site (`site/dist`) vers le dossier servi par la cible Hosting `site`
// (`backend/hosting/site`, voir `backend/firebase.json`). Le dossier cible est vidé d'abord : un
// fichier supprimé du site ne doit pas rester en ligne.
// Usage : `npm run build:site` (depuis la racine) ; les chemins partent de l'emplacement de ce
// script, pas du dossier courant.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(siteRoot, "..");
const source = join(siteRoot, "dist");
const target = join(repoRoot, "backend", "hosting", "site");

if (!existsSync(join(source, "index.html"))) {
  console.error(`Build introuvable : ${relative(repoRoot, join(source, "index.html"))} n'existe pas.`);
  console.error("Lancez d'abord « npm run build --workspace site » (ou « npm run build:site » à la racine).");
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });

console.log(`copié : ${relative(repoRoot, source)} -> ${relative(repoRoot, target)}`);

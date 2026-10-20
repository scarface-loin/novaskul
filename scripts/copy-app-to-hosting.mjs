// Copie le build d'une application (`<app>/dist`) vers le dossier servi par Hosting (voir
// `backend/firebase.json`) : `backend/hosting/site/app` pour l'application école,
// `backend/hosting/super-admin` pour le super-admin. Le dossier cible est vidé d'abord : un
// fichier supprimé de l'application ne doit pas rester en ligne. Même principe que
// `site/scripts/copy-to-hosting.mjs` pour le site vitrine.
// Usage : `npm run build:admin-school` ou `npm run build:super-admin` (depuis la racine).
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// L'application école est servie sous /app du site vitrine ; le super-admin a son propre site.
const TARGETS = { "admin-school": ["site", "app"], "super-admin": ["super-admin"] };
const APPS = Object.keys(TARGETS);
const app = process.argv[2];
if (!APPS.includes(app)) {
  console.error(`Application inconnue : « ${app ?? ""} ». Attendu : ${APPS.join(" ou ")}.`);
  process.exit(1);
}

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(repoRoot, app, "dist");
const target = join(repoRoot, "backend", "hosting", ...TARGETS[app]);

if (!existsSync(join(source, "index.html"))) {
  console.error(`Build introuvable : ${relative(repoRoot, join(source, "index.html"))} n'existe pas.`);
  console.error(`Lancez d'abord « npm run build --workspace ${app} ».`);
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });

console.log(`copié : ${relative(repoRoot, source)} -> ${relative(repoRoot, target)}`);

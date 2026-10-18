import { defineConfig } from "astro/config";

// Vitrine Novaskul : sortie 100 % statique, un fichier HTML par page (`/tarifs` -> `tarifs.html`),
// servi sans slash final par Firebase Hosting (`cleanUrls`, spec §4).
export default defineConfig({
  site: "https://novaskul.com",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
});

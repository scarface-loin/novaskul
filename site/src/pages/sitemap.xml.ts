import type { APIRoute } from "astro";
import { buildSitemap } from "../lib/sitemap";

// Généré au build en `sitemap.xml` (servi tel quel par Firebase Hosting) ; l'origine vient de `site`
// dans `astro.config.mjs`.
export const GET: APIRoute = () =>
  new Response(buildSitemap(import.meta.env.SITE), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });

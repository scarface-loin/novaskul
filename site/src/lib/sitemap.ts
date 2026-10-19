import { locales, routes, type RouteId } from "../i18n/routes";

/**
 * Routes absentes du sitemap : les pages de remerciement sont en `noindex` (elles ne servent qu'à
 * mesurer la conversion), les lister enverrait aux moteurs un signal contradictoire.
 */
const EXCLUDED: readonly RouteId[] = ["demoMerci"];

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/**
 * Sitemap XML (protocole sitemaps.org + alternates `xhtml:link`). Une `<url>` par route et par
 * langue ; chacune déclare les trois mêmes alternates (`fr`, `en`, `x-default` = français), comme
 * les balises `hreflang` de `Base.astro`. Les URL sont construites comme le `canonical` de
 * `Base.astro` (`new URL(chemin, origine).href`), donc l'accueil français est `https://…/`.
 */
export function buildSitemap(siteUrl: string): string {
  const absolute = (path: string) => escapeXml(new URL(path, siteUrl).href);
  const ids = (Object.keys(routes) as RouteId[]).filter((id) => !EXCLUDED.includes(id));

  const entries = ids.flatMap((id) => {
    const alternates = [
      { hreflang: "fr", href: absolute(routes[id].fr) },
      { hreflang: "en", href: absolute(routes[id].en) },
      { hreflang: "x-default", href: absolute(routes[id].fr) },
    ]
      .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${alt.href}" />`)
      .join("\n");

    return locales.map((locale) => `  <url>\n    <loc>${absolute(routes[id][locale])}</loc>\n${alternates}\n  </url>`);
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
}

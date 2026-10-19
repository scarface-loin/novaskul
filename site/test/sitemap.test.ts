import { describe, expect, it } from "vitest";
import { locales, routes } from "../src/i18n/routes";
import { buildSitemap } from "../src/lib/sitemap";

const SITE = "https://novaskul.com";

describe("buildSitemap", () => {
  const xml = buildSitemap(SITE);

  it("liste 9 routes × 2 langues, sans les pages de remerciement", () => {
    expect(xml.match(/<url>/g)).toHaveLength(18);
    expect(xml).not.toMatch(/merci|thanks/);
  });

  it("déclare l'espace de noms xhtml et un en-tête XML", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  });

  it("utilise les chemins traduits, sans slash final", () => {
    expect(xml).toContain("<loc>https://novaskul.com/en/pricing</loc>");
    expect(xml).toContain("<loc>https://novaskul.com/tarifs</loc>");
    expect(xml).toContain("<loc>https://novaskul.com/</loc>");
    expect(xml).toContain("<loc>https://novaskul.com/en</loc>");
  });

  it("donne à chaque URL ses 3 alternates (fr, en, x-default = français)", () => {
    expect(xml.match(/<xhtml:link /g)).toHaveLength(54);
    expect(xml).toContain('hreflang="x-default" href="https://novaskul.com/tarifs"');
    expect(xml).toContain('hreflang="fr" href="https://novaskul.com/tarifs"');
    expect(xml).toContain('hreflang="en" href="https://novaskul.com/en/pricing"');
  });

  it("inclut chaque route dans chaque langue, une seule fois", () => {
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(new Set(locs).size).toBe(locs.length);
    for (const id of Object.keys(routes).filter((id) => id !== "demoMerci") as (keyof typeof routes)[]) {
      for (const locale of locales) expect(locs).toContain(new URL(routes[id][locale], SITE).href);
    }
  });

  it("tolère un slash final sur l'origine du site", () => {
    expect(buildSitemap("https://novaskul.com/")).toBe(xml);
  });
});

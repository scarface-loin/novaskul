import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { fr } from "../src/i18n/fr";
import { t } from "../src/i18n";

/** Liste les chemins de toutes les feuilles (`nav.login`, …) d'un dictionnaire. */
function leafPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, child]) =>
      leafPaths(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

function leaves(value: unknown): [string, unknown][] {
  return leafPaths(value).map((path) => [
    path,
    path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], value),
  ]);
}

describe("dictionnaires", () => {
  it("FR et EN ont exactement les mêmes clés", () => {
    expect(leafPaths(en).sort()).toEqual(leafPaths(fr).sort());
  });

  it("aucune valeur n'est vide", () => {
    for (const dict of [fr, en]) {
      for (const [path, value] of leaves(dict)) {
        expect(typeof value, path).toBe("string");
        expect((value as string).trim(), path).not.toBe("");
      }
    }
  });

  it("t() renvoie le dictionnaire de la langue demandée", () => {
    expect(t("fr")).toBe(fr);
    expect(t("en")).toBe(en);
  });

  it("accueil : FAQ d'au moins 6 questions, et pas de « relances » (seul le suivi des impayés existe)", () => {
    expect(fr.home.faq.items.length).toBeGreaterThanOrEqual(6);
    expect(en.home.faq.items).toHaveLength(fr.home.faq.items.length);
    expect(JSON.stringify(fr.home)).not.toMatch(/relance/i);
    expect(JSON.stringify(en.home)).not.toMatch(/reminder/i);
  });

  it("libellés de boutons et message WhatsApp de référence", () => {
    expect(fr.common).toEqual({
      ctaDemo: "Demander une démo",
      ctaPricing: "Voir les tarifs",
      ctaLogin: "Se connecter",
      ctaStartFree: "Commencer gratuitement",
    });
    expect(en.common).toEqual({
      ctaDemo: "Book a demo",
      ctaPricing: "See pricing",
      ctaLogin: "Log in",
      ctaStartFree: "Start for free",
    });
    expect(fr.whatsapp.defaultMessage).toBe(
      "Bonjour, je souhaite une démo de Novaskul pour mon établissement.",
    );
    expect(en.whatsapp.defaultMessage).toBe("Hello, I would like a demo of Novaskul for my school.");
  });
});

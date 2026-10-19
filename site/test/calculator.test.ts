import { describe, expect, it, vi } from "vitest";
import { computeQuote } from "@nova-school/pricing";

// Paiement Mobile Money pas encore en ligne, quelle que soit la configuration du moment :
// le cas « en ligne » est couvert par calculatorCopy.test.ts.
vi.mock("../src/config/site", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/config/site")>();
  return { site: { ...original.site, mobileMoneyLive: false } };
});

import {
  MAX_STUDENTS,
  demoUrlFromQuote,
  describeQuote,
  evaluateInput,
  fillTemplate,
  formatNumber,
  formatXaf,
  normalizePeriod,
  parseStudents,
  tierBounds,
  tierRangeLabel,
} from "../src/lib/calculator";
import { buildCalculatorCopy } from "../src/lib/calculatorCopy";

/** Remplace toutes les espaces (insécables comprises) par une espace simple, pour comparer. */
const plain = (text: string) => text.replace(/\s/g, " ");

describe("parseStudents", () => {
  it.each([
    ["420", 420],
    [" 1 200 ", 1200],
    ["1 200", 1200],
    ["1\u00a0200", 1200],
    ["1\u202f200", 1200],
    ["100000", 100000],
    ["1", 1],
  ])("parse %j", (raw, expected) => {
    expect(parseStudents(raw)).toBe(expected);
  });

  it.each(["", "   ", "0", "-3", "12.5", "12,5", "abc", "12abc", "100001", "1e3", "+5"])(
    "rejette %j",
    (raw) => {
      expect(parseStudents(raw)).toBeNull();
    },
  );

  it("la borne haute est celle de MAX_STUDENTS", () => {
    expect(MAX_STUDENTS).toBe(100000);
  });
});

describe("formatXaf / formatNumber", () => {
  it("français : séparateur de milliers espace, suivi de FCFA", () => {
    expect(plain(formatXaf(112200, "fr"))).toBe("112 200 FCFA");
    expect(plain(formatXaf(0, "fr"))).toBe("0 FCFA");
  });

  it("anglais : séparateur de milliers virgule", () => {
    expect(formatXaf(112200, "en")).toBe("112,200 FCFA");
  });

  it("formatNumber n'ajoute pas de devise", () => {
    expect(plain(formatNumber(2000, "fr"))).toBe("2 000");
    expect(formatNumber(2000, "en")).toBe("2,000");
  });
});

describe("demoUrlFromQuote", () => {
  it("français : /demo, espaces dans l'ordre canonique", () => {
    expect(
      demoUrlFromQuote("fr", { students: 420, espaces: ["finances", "pedagogie"], period: "annee" }),
    ).toBe("/demo?eleves=420&espaces=pedagogie%2Cfinances&periode=annee");
  });

  it("anglais : /en/demo, mêmes noms de paramètres", () => {
    expect(
      demoUrlFromQuote("en", { students: 420, espaces: ["pilotage"], period: "trimestre" }),
    ).toBe("/en/demo?eleves=420&espaces=pilotage&periode=trimestre");
  });
});

describe("normalizePeriod", () => {
  it("ne laisse passer que « trimestre » et « annee »", () => {
    expect(normalizePeriod("annee")).toBe("annee");
    expect(normalizePeriod("trimestre")).toBe("trimestre");
    expect(normalizePeriod("mensuel")).toBe("trimestre");
    expect(normalizePeriod(null)).toBe("trimestre");
    expect(normalizePeriod(undefined)).toBe("trimestre");
  });
});

describe("evaluateInput", () => {
  const all = ["pedagogie", "finances", "pilotage"] as const;

  it("120 élèves, 3 espaces, année : 112 200 FCFA et 52 800 FCFA d'économies", () => {
    const result = evaluateInput("120", [...all], "annee");
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.students).toBe(120);
    expect(result.quote).toMatchObject({
      kind: "priced",
      tierId: "essentiel",
      period: "annee",
      total: 112200,
      savings: 52800,
    });
  });

  it("saisie invalide : pas de devis, jamais d'exception", () => {
    for (const raw of ["abc", "", "0", "100001", "12.5"]) {
      expect(evaluateInput(raw, [...all], "trimestre")).toEqual({ status: "invalid" });
    }
  });

  it("aucun espace : statut dédié plutôt qu'une RangeError", () => {
    expect(evaluateInput("120", [], "trimestre")).toEqual({ status: "no-espace" });
    expect(evaluateInput("120", ["inconnu" as never], "trimestre")).toEqual({ status: "no-espace" });
  });

  it("palier gratuit et palier sur devis", () => {
    expect(evaluateInput("30", ["pedagogie"], "annee")).toMatchObject({
      status: "ok",
      students: 30,
      quote: { kind: "free", tierId: "decouverte" },
    });
    expect(evaluateInput("2 500", ["pedagogie"], "trimestre")).toMatchObject({
      status: "ok",
      students: 2500,
      quote: { kind: "devis", tierId: "sur_devis" },
    });
  });

  it("une période inconnue est traitée comme « trimestre »", () => {
    const result = evaluateInput("120", ["pedagogie"], "mensuel" as never);
    expect(result).toMatchObject({ status: "ok", quote: { kind: "priced", period: "trimestre", total: 25000 } });
  });
});

describe("tierBounds / tierRangeLabel", () => {
  it("bornes de chaque palier, déduites de la configuration", () => {
    expect(tierBounds("decouverte")).toEqual({ min: 1, max: 50 });
    expect(tierBounds("essentiel")).toEqual({ min: 51, max: 300 });
    expect(tierBounds("etablissement")).toEqual({ min: 301, max: 800 });
    expect(tierBounds("grand")).toEqual({ min: 801, max: 2000 });
    expect(tierBounds("sur_devis")).toEqual({ min: 2001, max: null });
  });

  const copy = {
    upTo: "Jusqu’à {max} élèves",
    range: "{min} à {max} élèves",
    moreThan: "Plus de {max} élèves",
  };

  it("libellés : jusqu'à / de … à … / plus de", () => {
    expect(plain(tierRangeLabel("decouverte", copy, "fr"))).toBe("Jusqu’à 50 élèves");
    expect(plain(tierRangeLabel("essentiel", copy, "fr"))).toBe("51 à 300 élèves");
    expect(plain(tierRangeLabel("grand", copy, "fr"))).toBe("801 à 2 000 élèves");
    expect(plain(tierRangeLabel("sur_devis", copy, "fr"))).toBe("Plus de 2 000 élèves");
    expect(tierRangeLabel("grand", { ...copy, range: "{min} to {max} students" }, "en")).toBe(
      "801 to 2,000 students",
    );
  });
});

describe("fillTemplate", () => {
  it("remplace les jetons connus et laisse les autres tels quels", () => {
    expect(fillTemplate("Vous économisez {amount} ({x})", { amount: "52 800" })).toBe(
      "Vous économisez 52 800 ({x})",
    );
  });
});

describe("describeQuote (textes du total, depuis les vrais dictionnaires)", () => {
  const all = ["pedagogie", "finances", "pilotage"] as const;

  it("120 élèves, 3 espaces, année : 112 200 FCFA / année scolaire et 52 800 FCFA d'économies", () => {
    const quote = computeQuote({ students: 120, espaces: [...all], period: "annee" });
    const view = describeQuote(quote, buildCalculatorCopy("fr"), "fr");
    expect(plain(view.total)).toBe("112 200 FCFA");
    expect(view.suffix).toBe("/ année scolaire");
    expect(plain(view.savings)).toBe("Vous économisez 52 800 FCFA");
    expect(view.tierName).toBe("Essentiel");
    expect(plain(view.tierLine)).toBe("Palier : Essentiel · 51 à 300 élèves");
  });

  it("anglais", () => {
    const quote = computeQuote({ students: 120, espaces: [...all], period: "annee" });
    const view = describeQuote(quote, buildCalculatorCopy("en"), "en");
    expect(view.total).toBe("112,200 FCFA");
    expect(view.suffix).toBe("/ school year");
    expect(view.savings).toBe("You save 52,800 FCFA");
    expect(view.tierLine).toBe("Tier: Essential · 51 to 300 students");
  });

  it("un espace au trimestre : pas d'économies, suffixe trimestriel", () => {
    const quote = computeQuote({ students: 120, espaces: ["pedagogie"], period: "trimestre" });
    const view = describeQuote(quote, buildCalculatorCopy("fr"), "fr");
    expect(plain(view.total)).toBe("25 000 FCFA");
    expect(view.suffix).toBe("/ trimestre");
    expect(view.savings).toBe("");
  });

  it("palier gratuit : « Gratuit » et les 3 espaces inclus, sans frais", () => {
    const quote = computeQuote({ students: 30, espaces: ["pedagogie"], period: "annee" });
    const view = describeQuote(quote, buildCalculatorCopy("fr"), "fr");
    expect(view.total).toBe("Gratuit");
    expect(view.note).toBe("Jusqu’à 50 élèves, les 3 espaces inclus");
    expect([view.suffix, view.savings, view.fees]).toEqual(["", "", ""]);
  });

  it("au-delà de 2 000 élèves : « Sur devis »", () => {
    const quote = computeQuote({ students: 2500, espaces: ["pedagogie"], period: "trimestre" });
    const view = describeQuote(quote, buildCalculatorCopy("fr"), "fr");
    expect(view.total).toBe("Sur devis");
    expect(view.tierName).toBe("");
    expect(plain(view.note)).toContain("2 000");
    expect(view.tierLine).toContain("Sur devis");
    expect([view.suffix, view.savings, view.fees]).toEqual(["", "", ""]);
  });

  it("frais : aucune mention de Mobile Money tant que le paiement n'est pas en ligne", () => {
    const quote = computeQuote({ students: 120, espaces: ["pedagogie"], period: "trimestre" });
    for (const locale of ["fr", "en"] as const) {
      const view = describeQuote(quote, buildCalculatorCopy(locale), locale);
      expect(view.fees).not.toBe("");
      expect(view.fees).not.toMatch(/mobile\s*money/i);
    }
  });
});

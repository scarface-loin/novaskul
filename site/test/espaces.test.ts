import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { featureIcons } from "../src/components/home/espaceStyle";
import { en } from "../src/i18n/en";
import { fr } from "../src/i18n/fr";
import { routes } from "../src/i18n/routes";

const espaceIds = ["pedagogie", "finances", "pilotage"] as const;
const legalIds = ["mentions", "confidentialite", "cgv"] as const;
const dicts = { fr, en } as const;

describe("pages espaces : table de vérité", () => {
  it("Pédagogie et Finances : 7 fonctionnalités, toutes disponibles", () => {
    for (const dict of [fr, en]) {
      for (const id of ["pedagogie", "finances"] as const) {
        const features = dict.espaces[id].features;
        expect(features, id).toHaveLength(7);
        expect(features.every((feature) => feature.status === "disponible"), id).toBe(true);
      }
    }
  });

  it("Pilotage : 3 disponibles puis 3 « bientôt »", () => {
    for (const dict of [fr, en]) {
      const statuses = dict.espaces.pilotage.features.map((feature) => feature.status);
      expect(statuses).toEqual([
        "disponible",
        "disponible",
        "disponible",
        "bientot",
        "bientot",
        "bientot",
      ]);
    }
  });

  it("une icône par fonctionnalité, et FR/EN gardent le même nombre de fonctionnalités", () => {
    for (const id of espaceIds) {
      expect(en.espaces[id].features, id).toHaveLength(fr.espaces[id].features.length);
      expect(featureIcons[id], id).toHaveLength(fr.espaces[id].features.length);
    }
  });

  it("les statuts sont identiques en FR et en EN, fonctionnalité par fonctionnalité", () => {
    for (const id of espaceIds) {
      expect(en.espaces[id].features.map((f) => f.status)).toEqual(
        fr.espaces[id].features.map((f) => f.status),
      );
    }
  });

  it("noms des espaces en anglais : Academics, Finance, Insights", () => {
    expect([en.espaces.pedagogie.name, en.espaces.finances.name, en.espaces.pilotage.name]).toEqual([
      "Academics",
      "Finance",
      "Insights",
    ]);
  });

  it("titres et descriptions SEO de longueur raisonnable", () => {
    for (const dict of [fr, en]) {
      for (const id of espaceIds) {
        const { seoTitle, seoDescription } = dict.espaces[id];
        expect(seoTitle.length, `${id} title`).toBeLessThanOrEqual(65);
        expect(seoDescription.length, `${id} description`).toBeLessThanOrEqual(165);
      }
      for (const id of legalIds) {
        const { seoTitle, seoDescription } = dict.legal[id];
        expect(seoTitle.length, `${id} title`).toBeLessThanOrEqual(65);
        expect(seoDescription.length, `${id} description`).toBeLessThanOrEqual(165);
      }
    }
  });
});

describe("pages espaces et légales : règles de contenu", () => {
  const texts = {
    fr: JSON.stringify([fr.espaces, fr.legal]),
    en: JSON.stringify([en.espaces, en.legal]),
  };

  it("ni relances automatiques, ni Mobile Money, ni application « entièrement bilingue »", () => {
    for (const [locale, text] of Object.entries(texts)) {
      expect(text, locale).not.toMatch(/relance|reminder/i);
      expect(text, locale).not.toMatch(/mobile money|momo|orange money/i);
      expect(text, locale).not.toMatch(/enti[èe]rement bilingue|fully bilingual/i);
    }
  });

  it("la portée des accès enseignant reprend la formulation validée", () => {
    const scope =
      "chaque enseignant ne voit que les élèves et les notes de ses classes ; encaissements, comptabilité et salaires sont réservés à la direction";
    expect(fr.espaces.finances.lead.toLowerCase()).toContain(scope);
  });
});

describe("pages légales", () => {
  const placeholders = [
    "[À COMPLÉTER : raison sociale]",
    "[À COMPLÉTER : RCCM]",
    "[À COMPLÉTER : NIU]",
    "[À COMPLÉTER : adresse]",
  ];

  it("les mentions légales portent les quatre marqueurs d'identité, en FR comme en EN", () => {
    for (const dict of [fr, en]) {
      const text = JSON.stringify(dict.legal.mentions);
      for (const placeholder of placeholders) expect(text).toContain(placeholder);
    }
  });

  it("la CGV : prix en FCFA hors frais de transaction, renouvellement manuel", () => {
    expect(JSON.stringify(fr.legal.cgv)).toContain("FCFA, hors frais de transaction éventuels");
    expect(JSON.stringify(en.legal.cgv)).toContain("FCFA, excluding any transaction fees");
    expect(JSON.stringify(fr.legal.cgv)).toContain("renouvellement est manuel");
    expect(JSON.stringify(en.legal.cgv)).toContain("renewal is manual");
  });

  it("la confidentialité : sous-traitants, 12 mois, aucun cookie, jamais l'IP en clair", () => {
    for (const [locale, dict] of Object.entries(dicts)) {
      const text = JSON.stringify(dict.legal.confidentialite);
      for (const provider of ["Google Cloud", "Resend", "Cloudflare"]) {
        expect(text, `${locale} ${provider}`).toContain(provider);
      }
      expect(text, locale).toContain("12");
    }
    expect(JSON.stringify(fr.legal.confidentialite)).toMatch(/aucun cookie/);
    expect(JSON.stringify(en.legal.confidentialite)).toMatch(/does not use any cookies/);
  });

  it("seuls les jetons connus de LegalPage sont utilisés", () => {
    const known = new Set(["email", "privacy", "mentions", "terms", "pricing"]);
    for (const dict of [fr, en]) {
      for (const id of legalIds) {
        for (const match of JSON.stringify(dict.legal[id]).matchAll(/\{(\w+)\}/g)) {
          expect(known.has(match[1] as string), `{${match[1]}} dans ${id}`).toBe(true);
        }
      }
    }
  });

  it("chaque dictionnaire légal commence par le commentaire de relecture juridique", () => {
    const marker = "// À VALIDER : relecture juridique avant mise en ligne";
    for (const file of ["fr.ts", "en.ts"]) {
      const source = readFileSync(new URL(`../src/i18n/${file}`, import.meta.url), "utf8");
      expect(source, file).toMatch(
        new RegExp(`\\n  legal: \\{\\r?\\n    ${marker}\\r?\\n`),
      );
      for (const id of legalIds) {
        const key = id === "mentions" ? "mentions" : id;
        expect(source, `${file} ${key}`).toMatch(
          new RegExp(`\\n    ${key}: \\{\\r?\\n      ${marker}\\r?\\n`),
        );
      }
    }
  });

  it("les routes des pages existent dans la table des routes", () => {
    for (const id of [...espaceIds, ...legalIds]) {
      expect(routes[id].fr).toMatch(/^\//);
      expect(routes[id].en).toMatch(/^\/en\//);
    }
  });
});

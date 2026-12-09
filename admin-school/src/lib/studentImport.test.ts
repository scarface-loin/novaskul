import { describe, expect, it } from "vitest";
import { findDuplicates, summarizeImport, toImportRows, type ImportRow } from "./studentImport";

const extracted = (over: Partial<{ nom: string; prenom: string; confidenceScore: number; isRepeater: boolean }> = {}) => ({
  nom: "MBARGA",
  prenom: "Awa",
  sexe: null,
  dateNaissance: null,
  isRepeater: false,
  confidenceScore: 0.9,
  ...over,
});

const row = (over: Partial<ImportRow> = {}): ImportRow => ({
  key: Math.random().toString(36),
  included: true,
  nom: "MBARGA",
  prenom: "Awa",
  sexe: null,
  dateNaissance: null,
  isRepeater: false,
  lowConfidence: false,
  ...over,
});

describe("toImportRows", () => {
  it("décoche les lignes sous 0,7 de confiance et garde celles à 0,7", () => {
    const [low, ok] = toImportRows([extracted({ confidenceScore: 0.69 }), extracted({ confidenceScore: 0.7 })]);
    expect(low.included).toBe(false);
    expect(low.lowConfidence).toBe(true);
    expect(ok.included).toBe(true);
    expect(ok.lowConfidence).toBe(false);
  });

  it("décoche une ligne sans prénom même si la lecture est sûre", () => {
    const [r] = toImportRows([extracted({ prenom: "", confidenceScore: 1 })]);
    expect(r.included).toBe(false);
    expect(r.lowConfidence).toBe(true);
  });

  it("donne une clé distincte à chaque ligne et garde le statut redoublant", () => {
    const rows = toImportRows([extracted({ isRepeater: true }), extracted()]);
    expect(rows[0].key).not.toBe(rows[1].key);
    expect(rows[0].isRepeater).toBe(true);
  });
});

describe("summarizeImport", () => {
  it("aucune ligne : message dédié et envoi impossible", () => {
    expect(summarizeImport([], 50)).toMatchObject({
      found: 0,
      selected: 0,
      canSubmit: false,
      message: "Aucun élève trouvé dans ce fichier.",
    });
  });

  it("plus de lignes cochées que de places : bloque avec le message de quota", () => {
    const rows = Array.from({ length: 12 }, () => row());
    expect(summarizeImport(rows, 10)).toMatchObject({
      found: 12,
      selected: 12,
      overQuota: true,
      canSubmit: false,
      message: "Il reste 10 places, vous en avez coché 12. Décochez des lignes ou demandez une hausse de quota.",
    });
  });

  it("autant de lignes que de places : envoi possible", () => {
    const rows = Array.from({ length: 10 }, () => row());
    expect(summarizeImport(rows, 10)).toMatchObject({ selected: 10, overQuota: false, canSubmit: true, message: null });
  });

  it("une ligne cochée sans nom bloque l'envoi ; les lignes décochées ne comptent pas", () => {
    expect(summarizeImport([row(), row({ nom: " " })], 10).canSubmit).toBe(false);
    expect(summarizeImport([row(), row({ nom: "", included: false })], 10)).toMatchObject({ selected: 1, canSubmit: true });
  });

  it("aucune ligne cochée : envoi impossible", () => {
    expect(summarizeImport([row({ included: false })], 10).canSubmit).toBe(false);
  });
});

describe("findDuplicates", () => {
  it("repère un élève déjà inscrit sans tenir compte des accents, de la casse ni des espaces", () => {
    const rows = [row({ key: "a", nom: "ÉTOUNDI", prenom: "Jean" }), row({ key: "b", nom: "MBARGA", prenom: "Awa" })];
    const dup = findDuplicates(rows, [{ nom: "Etoundi", prenom: " jean " }]);
    expect([...dup]).toEqual(["a"]);
  });
});

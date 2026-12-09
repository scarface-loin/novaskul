import { describe, expect, it } from "vitest";
import type { SchoolRole } from "./auth";
import { ESPACE_ORDER, espaceHome, espacesForRole, homeForRole, navForEspace, routeMeta } from "./espaces";

const ROLES: SchoolRole[] = ["admin_ecole", "censeur", "surveillant_general", "enseignant", "secretaire"];

describe("routeMeta", () => {
  it.each([
    ["/espaces", null, "Accueil"],
    ["/tableau-de-bord", "pilotage", "Tableau de bord"],
    ["/eleves", "etablissement", "Élèves"],
    ["/eleves/nouveau", "etablissement", "Inscrire un élève"],
    ["/eleves/importer", "etablissement", "Importer une liste"],
    ["/eleves/abc123", "etablissement", "Fiche élève"],
    ["/classes/nouvelles", "etablissement", "Créer plusieurs classes"],
    ["/classes/6e-a", "etablissement", "Classe"],
    ["/appel", "pedagogie", "Appel"],
    ["/notes", "pedagogie", "Notes"],
    ["/absences", "pedagogie", "Heures d'absence"],
    ["/paiements", "finances", "Paiements"],
    ["/paiements/abc123", "finances", "Enregistrer un paiement"],
    ["/comptabilite", "finances", "Comptabilité"],
    ["/profil", null, "Profil"],
  ])("%s → espace %s", (path, espace, title) => {
    expect(routeMeta(path)).toMatchObject({ espace, title });
  });

  it("adresse inconnue : aucun espace", () => {
    expect(routeMeta("/inconnu")).toBeUndefined();
  });
});

describe("espacesForRole", () => {
  it("le censeur n'a pas Finances, l'enseignant n'a que Pédagogie", () => {
    expect(espacesForRole("admin_ecole")).toEqual(ESPACE_ORDER);
    expect(espacesForRole("censeur")).not.toContain("finances");
    expect(espacesForRole("surveillant_general")).toEqual(["etablissement", "pedagogie"]);
    expect(espacesForRole("enseignant")).toEqual(["pedagogie"]);
    expect(espacesForRole(null)).toEqual([]);
  });

  it("chaque espace visible a au moins un lien, et chaque lien mène à une page connue de son espace", () => {
    for (const role of ROLES) {
      for (const schoolType of ["primaire", "secondaire"] as const) {
        for (const espace of espacesForRole(role)) {
          const items = navForEspace(espace, role, schoolType);
          expect(items.length, `${role}/${espace}`).toBeGreaterThan(0);
          for (const item of items) expect(routeMeta(item.href)?.espace, item.href).toBe(espace);
        }
      }
    }
  });

  it("4 liens au plus hors menu « Plus » (barre d'onglets mobile)", () => {
    for (const role of ROLES) {
      for (const schoolType of ["primaire", "secondaire"] as const) {
        for (const espace of ESPACE_ORDER) {
          const primary = navForEspace(espace, role, schoolType).filter((i) => !i.overflow);
          expect(primary.length, `${role}/${espace}/${schoolType}`).toBeLessThanOrEqual(4);
        }
      }
    }
  });
});

describe("navForEspace", () => {
  it("pas de finance hors du chef d'établissement", () => {
    expect(navForEspace("finances", "censeur", "secondaire")).toEqual([]);
    expect(navForEspace("finances", "enseignant", "secondaire")).toEqual([]);
  });

  it("au primaire, l'enseignant fait l'appel ; pas de nomination de censeur ou de surveillant", () => {
    const keys = (role: SchoolRole, type: "primaire" | "secondaire", espace: "pedagogie" | "etablissement") =>
      navForEspace(espace, role, type).map((i) => i.key);
    expect(keys("enseignant", "primaire", "pedagogie")).toContain("appel");
    expect(keys("enseignant", "secondaire", "pedagogie")).not.toContain("appel");
    expect(keys("admin_ecole", "secondaire", "etablissement")).toContain("personnel");
  });
});

describe("pages d'arrivée", () => {
  it("direction sur le lanceur, enseignant sur ses classes, surveillant sur l'appel", () => {
    expect(homeForRole("admin_ecole")).toBe("/espaces");
    expect(homeForRole("censeur")).toBe("/espaces");
    expect(homeForRole("enseignant")).toBe("/mes-classes");
    expect(homeForRole("surveillant_general")).toBe("/appel");
    expect(espaceHome("finances", "admin_ecole", "secondaire")).toBe("/paiements");
    expect(espaceHome("finances", "censeur", "secondaire")).toBe("/espaces");
  });
});

describe("secrétaire pédagogique", () => {
  it("n'a que la Pédagogie : notes, scan, absences, bulletins ; arrive sur les notes", () => {
    expect(espacesForRole("secretaire")).toEqual(["pedagogie"]);
    for (const type of ["primaire", "secondaire"] as const) {
      expect(navForEspace("pedagogie", "secretaire", type).map((i) => i.key)).toEqual(["notes", "scanner", "absences", "bulletins"]);
      expect(navForEspace("finances", "secretaire", type)).toEqual([]);
    }
    expect(homeForRole("secretaire")).toBe("/notes");
  });

  it("la direction et le surveillant saisissent aussi les heures d'absence", () => {
    const keys = (role: SchoolRole) => navForEspace("pedagogie", role, "secondaire").map((i) => i.key);
    expect(keys("admin_ecole")).toContain("absences");
    expect(keys("surveillant_general")).toContain("absences");
    expect(keys("admin_ecole")).toContain("notes");
  });

  it("le chef d'établissement peut nommer un secrétaire au primaire", () => {
    expect(navForEspace("etablissement", "admin_ecole", "primaire").map((i) => i.key)).toContain("personnel");
  });
});

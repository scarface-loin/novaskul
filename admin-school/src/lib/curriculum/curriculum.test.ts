import { describe, expect, it } from "vitest";
import {
  LEVELS,
  defaultSubjects,
  divisionNames,
  getLevel,
  levelsForSchool,
  markExisting,
  needsProfile,
  normalizeName,
} from "./index";

describe("intégrité du catalogue", () => {
  it("identifiants de niveaux uniques", () => {
    const ids = LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(LEVELS.map((l) => [l.id, l] as const))("%s : liste de matières cohérente", (id, level) => {
    const subjects = defaultSubjects(id);
    expect(subjects.length, level.label).toBeGreaterThanOrEqual(3);
    for (const s of subjects) {
      expect(s.name.trim()).not.toBe("");
      expect(s.category.trim()).not.toBe("");
      expect(s.coefficient).toBeGreaterThanOrEqual(0.5);
      expect(s.coefficient).toBeLessThanOrEqual(20);
    }
    const keys = subjects.map((s) => normalizeName(s.name));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("libellés uniques dans un même profil bilingue général et technique", () => {
    const labels = LEVELS.map((l) => normalizeName(l.label));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("defaultSubjects renvoie une copie modifiable", () => {
    defaultSubjects("fr-sec-gen-6e")[0].name = "modifié";
    expect(defaultSubjects("fr-sec-gen-6e")[0].name).not.toBe("modifié");
    expect(defaultSubjects("inconnu")).toEqual([]);
  });
});

describe("levelsForSchool", () => {
  it("primaire bilingue : deux groupes, francophone d'abord", () => {
    const groups = levelsForSchool("primaire", { sections: ["anglophone", "francophone"] });
    expect(groups.map((g) => g.section)).toEqual(["francophone", "anglophone"]);
    expect(groups[0].levels.map((l) => l.label)).toContain("SIL");
    expect(groups[1].levels.map((l) => l.label)).toContain("Class 1");
    expect(groups[0].levels.every((l) => l.section === "francophone")).toBe(true);
  });

  it("secondaire francophone général et technique : deux groupes, niveaux ordonnés", () => {
    const groups = levelsForSchool("secondaire", { sections: ["francophone"], enseignements: ["general", "technique"] });
    expect(groups.map((g) => g.enseignement)).toEqual(["general", "technique"]);
    const labels = groups[0].levels.map((l) => l.label);
    expect(labels.slice(0, 4)).toEqual(["6e", "5e", "4e", "3e"]);
    expect(labels).toContain("1ère D");
    expect(groups[0].levels.some((l) => l.label === "SIL")).toBe(false);
  });

  it("anglophone général : Form 1 à Upper Sixth", () => {
    const [group] = levelsForSchool("secondaire", { sections: ["anglophone"], enseignements: ["general"] });
    const labels = group.levels.map((l) => l.label);
    expect(labels[0]).toBe("Form 1");
    expect(labels).toContain("Upper Sixth Science");
  });

  it("supérieur ou profil absent : rien", () => {
    expect(levelsForSchool("superieur", { sections: ["francophone"] })).toEqual([]);
    expect(levelsForSchool("secondaire", {})).toEqual([]);
  });

  it("enseignement technique : tronc commun et matières professionnelles", () => {
    const [group] = levelsForSchool("secondaire", { sections: ["francophone"], enseignements: ["technique"] });
    const names = defaultSubjects(group.levels[0].id).map((s) => s.name);
    expect(names).toContain("Matières professionnelles (à préciser)");
    expect(names).toContain("Mathématiques");
  });
});

describe("needsProfile", () => {
  it.each([
    [{ type: "secondaire" as const }, true],
    [{ type: "primaire" as const, sections: [] }, true],
    [{ type: "primaire" as const, sections: ["francophone" as const] }, false],
    [{ type: "secondaire" as const, sections: ["francophone" as const] }, true],
    [{ type: "secondaire" as const, sections: ["francophone" as const], enseignements: ["general" as const] }, false],
    [{ type: "superieur" as const }, false],
  ])("%o → %s", (school, expected) => {
    expect(needsProfile(school)).toBe(expected);
  });
});

describe("divisionNames", () => {
  it("lettres, chiffres pour les séries, nom seul pour une division", () => {
    expect(divisionNames(getLevel("fr-sec-gen-6e")!, 2)).toEqual(["6e A", "6e B"]);
    expect(divisionNames(getLevel("fr-sec-gen-2ndeC")!, 2)).toEqual(["2nde C1", "2nde C2"]);
    expect(divisionNames(getLevel("en-sec-gen-l6sci")!, 2)).toEqual(["Lower Sixth Science 1", "Lower Sixth Science 2"]);
    expect(divisionNames(getLevel("fr-sec-gen-6e")!, 1)).toEqual(["6e"]);
    expect(divisionNames(getLevel("fr-sec-gen-6e")!, 0)).toEqual([]);
  });
});

describe("markExisting", () => {
  it("compare sans casse ni accents", () => {
    const marked = markExisting(["MATHÉMATIQUES", " anglais "], [
      { name: "Mathématiques", coefficient: 4, category: "Sciences" },
      { name: "Anglais", coefficient: 3, category: "Lettres" },
      { name: "SVT", coefficient: 2, category: "Sciences" },
    ]);
    expect(marked.map((s) => s.existing)).toEqual([true, true, false]);
  });
});

describe("markExisting : noms usuels équivalents", () => {
  const proposed = ["SVTEEHB", "Histoire", "Géographie", "Éducation physique et sportive", "Éducation à la citoyenneté et morale", "Mathématiques", "Physique-Chimie-Technologie", "Chimie"].map(
    (name) => ({ name, coefficient: 2, category: "x" })
  );

  it("SVT, Histoire-Géographie, EPS, ECM, Maths, PCT reconnues ; Chimie reste nouvelle", () => {
    const marked = markExisting(["SVT", "Histoire-Géographie", "EPS", "E.C.M.", "Maths", "PCT"], proposed);
    expect(marked.filter((s) => !s.existing).map((s) => s.name)).toEqual(["Chimie"]);
  });

  it("anglophone : PE, Maths, ICT", () => {
    const marked = markExisting(["PE", "Maths", "Computer Science"], [
      { name: "Physical Education", coefficient: 1, category: "x" },
      { name: "Mathematics", coefficient: 3, category: "x" },
      { name: "ICT", coefficient: 1, category: "x" },
      { name: "Biology", coefficient: 2, category: "x" },
    ]);
    expect(marked.map((s) => s.existing)).toEqual([true, true, true, false]);
  });
});


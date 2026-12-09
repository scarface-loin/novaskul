import { describe, expect, it } from "vitest";
import { checkedSubjects, subjectErrors, toEditable } from "./subjectList";

describe("liste de matières à ajuster", () => {
  const items = toEditable([
    { name: "Français", coefficient: 4, category: "Lettres", existing: true },
    { name: "SVT", coefficient: 2, category: "Sciences" },
  ]);

  it("toEditable : cochées sauf les matières déjà présentes", () => {
    expect(items.map((i) => i.checked)).toEqual([false, true]);
    expect(new Set(items.map((i) => i.key)).size).toBe(2);
    expect(items[0].coefficient).toBe("4");
  });

  it("checkedSubjects : seulement les cochées, nom nettoyé, coefficient numérique (virgule acceptée)", () => {
    const list = [...items, { ...items[1], key: "x", name: "  Chimie ", coefficient: "1,5" }];
    expect(checkedSubjects(list)).toEqual([
      { name: "SVT", coefficient: 2, category: "Sciences" },
      { name: "Chimie", coefficient: 1.5, category: "Sciences" },
    ]);
  });

  it("subjectErrors : nom vide, coefficient hors bornes, doublon (cochées seulement)", () => {
    const base = items[1];
    expect(subjectErrors([base])).toEqual({});
    expect(subjectErrors([{ ...base, name: " " }])).toEqual({ [base.key]: "Nom requis." });
    expect(subjectErrors([{ ...base, coefficient: "0" }])[base.key]).toMatch(/Coefficient/);
    expect(subjectErrors([{ ...base, coefficient: "abc" }])[base.key]).toMatch(/Coefficient/);
    expect(subjectErrors([{ ...base, name: "", checked: false }])).toEqual({});
    const dup = { ...base, key: "y", name: "svt" };
    expect(subjectErrors([base, dup])).toEqual({ y: "Matière en double." });
  });
});

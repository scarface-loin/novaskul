import { describe, expect, it } from "vitest";
import { bulletinTypeOptions, sequencesOf } from "./periods";
import type { AcademicPeriod } from "./types";

const p = (id: string, order: number, keys?: number[]): AcademicPeriod => ({
  id,
  label: `${order === 1 ? "1er" : `${order}e`} trimestre`,
  type: "trimestre",
  order,
  ...(keys ? { sequences: keys.map((n) => ({ key: `seq${n}`, label: `Séquence ${n}` })) } : {}),
});
const periods = [p("t1", 1, [1, 2]), p("t2", 2, [3, 4]), p("t3", 3, [5, 6])];

describe("sequencesOf", () => {
  it("prend les séquences de la période", () => {
    expect(sequencesOf(periods[1], { sequencesParPeriode: ["seq1"] })).toEqual([
      { key: "seq3", label: "Séquence 3" },
      { key: "seq4", label: "Séquence 4" },
    ]);
  });
  it("sinon la liste globale de l'établissement", () => {
    expect(sequencesOf(p("x", 1), { sequencesParPeriode: ["seq1", "seq2"] })).toEqual([
      { key: "seq1", label: "Séquence 1" },
      { key: "seq2", label: "Séquence 2" },
    ]);
    expect(sequencesOf(p("x", 1), undefined)).toEqual([]);
  });
});

describe("bulletinTypeOptions", () => {
  it("une option par séquence, puis le trimestre", () => {
    expect(bulletinTypeOptions(periods[0], periods)).toEqual([
      { value: "sequence:seq1", label: "Séquence 1" },
      { value: "sequence:seq2", label: "Séquence 2" },
      { value: "trimestre", label: "Trimestre" },
    ]);
  });
  it("le dernier de trois trimestres porte le bilan annuel", () => {
    expect(bulletinTypeOptions(periods[2], periods).at(-1)).toEqual({ value: "trimestre", label: "Trimestre et bilan annuel" });
  });
});

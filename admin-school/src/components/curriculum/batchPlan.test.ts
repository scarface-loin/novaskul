import { describe, expect, it } from "vitest";
import { MAX_WRITES, conflictingNames, countWrites } from "./batchPlan";

describe("plan de création en lot", () => {
  it("conflictingNames : doublons entre elles et avec l'existant, sans casse ni accents", () => {
    expect(conflictingNames(["6e A", "6e B", "6E  a", "5e A", "  "], ["5e a"])).toEqual(new Set(["6e a", "5e a"]));
    expect(conflictingNames(["6e A", "6e B"], [])).toEqual(new Set());
  });

  it("countWrites : une écriture par classe et par matière", () => {
    expect(countWrites([{ classes: 2, subjects: 10 }, { classes: 1, subjects: 12 }])).toBe(2 * 11 + 13);
    expect(MAX_WRITES).toBe(450);
  });
});

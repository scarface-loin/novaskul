import { describe, expect, it, vi } from "vitest";

// Paiement Mobile Money en ligne : la mention des frais cite alors Mobile Money.
vi.mock("../src/config/site", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/config/site")>();
  return { site: { ...original.site, mobileMoneyLive: true } };
});

import { buildCalculatorCopy } from "../src/lib/calculatorCopy";

describe("buildCalculatorCopy avec Mobile Money en ligne", () => {
  it("la mention des frais cite Mobile Money, dans chaque langue", () => {
    expect(buildCalculatorCopy("fr").fees).toBe("Hors frais de transaction Mobile Money.");
    expect(buildCalculatorCopy("en").fees).toBe("Mobile Money transaction fees not included.");
  });
});

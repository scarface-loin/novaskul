import { describe, expect, it } from "vitest";
import { SCHOOL_ROLES } from "./roles";

describe("SCHOOL_ROLES", () => {
  it("le secrétaire pédagogique peut ouvrir l'application", () => {
    expect(SCHOOL_ROLES).toContain("secretaire");
    expect(SCHOOL_ROLES).not.toContain("superadmin");
  });
});

import { describe, expect, it } from "vitest";
import { BRAND_INK, JADE, STAR, logoIconSvg } from "../src/brand/index.ts";

describe("brand", () => {
  it("expose la palette jade de la spec", () => {
    expect(JADE[700]).toBe("#027A48");
    expect(JADE[500]).toBe("#12B76A");
    expect(Object.keys(JADE)).toHaveLength(11);
    expect(STAR).toBe("#F5B700");
    expect(BRAND_INK).toBe("#0F2A1E");
  });

  it("logoIconSvg : version décorative par défaut", () => {
    const svg = logoIconSvg();
    expect(svg).toContain('viewBox="0 0 56 56"');
    ["#12B76A", "#039855", "#6CE9A6", "#F5B700"].forEach((c) => expect(svg).toContain(c));
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('width="40"');
    expect(svg).not.toContain("<title>");
    expect(svg).not.toContain('role="img"');
  });

  it("logoIconSvg : version accessible avec titre", () => {
    const titled = logoIconSvg({ size: 28, title: "Novaskul" });
    expect(titled).toContain('role="img"');
    expect(titled).toContain("<title>Novaskul</title>");
    expect(titled).toContain('width="28"');
    expect(titled).not.toContain("aria-hidden");
  });

  it("logoIconSvg : échappe le titre", () => {
    const svg = logoIconSvg({ title: `<b>"A" & 'B'</b>` });
    expect(svg).toContain("<title>&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;</title>");
    expect(svg).not.toContain("<b>");
  });
});

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RepeaterBadge } from "../src/components/RepeaterBadge";

describe("RepeaterBadge", () => {
  it("affiche un R lisible par les lecteurs d'écran quand l'élève redouble", () => {
    const html = renderToStaticMarkup(createElement(RepeaterBadge, { show: true }));
    expect(html).toContain(">R<");
    expect(html).toContain('title="Redoublant(e)"');
    expect(html).toContain('aria-label="Redoublant(e)"');
    expect(html).toContain("bg-brand-100");
    expect(html).toContain("text-brand-800");
  });

  it("n'affiche rien sinon", () => {
    expect(renderToStaticMarkup(createElement(RepeaterBadge, { show: false }))).toBe("");
    expect(renderToStaticMarkup(createElement(RepeaterBadge, {}))).toBe("");
  });
});

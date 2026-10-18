import { describe, expect, it } from "vitest";
import { faqJsonLd, organizationJsonLd, softwareApplicationJsonLd } from "../src/lib/jsonld";

describe("softwareApplicationJsonLd", () => {
  it("une offre par palier avec prix (découverte à 0, puis le prix de départ de chaque palier payant)", () => {
    const app = softwareApplicationJsonLd("fr");
    expect(app["@type"]).toBe("SoftwareApplication");
    expect(app.offers.map((o) => o.price)).toEqual([0, 10000, 20000, 35000]);
    expect(app.offers.every((o) => o.priceCurrency === "XAF")).toBe(true);
  });

  it("textes et URL dans la langue demandée", () => {
    const fr = softwareApplicationJsonLd("fr");
    const en = softwareApplicationJsonLd("en");
    expect(fr.url).toBe("https://novaskul.com/");
    expect(en.url).toBe("https://novaskul.com/en");
    expect(fr.offers[0].name).not.toBe(en.offers[0].name);
    expect(fr.description).not.toBe(en.description);
  });
});

describe("faqJsonLd", () => {
  it("transforme les questions en FAQPage", () => {
    const faq = faqJsonLd([{ q: "Q1", a: "A1" }]);
    expect(faq["@type"]).toBe("FAQPage");
    expect(faq.mainEntity[0]).toEqual({
      "@type": "Question",
      name: "Q1",
      acceptedAnswer: { "@type": "Answer", text: "A1" },
    });
  });
});

describe("organizationJsonLd", () => {
  it("décrit Novaskul", () => {
    expect(organizationJsonLd()).toMatchObject({
      "@type": "Organization",
      name: "Novaskul",
      url: "https://novaskul.com",
    });
  });
});

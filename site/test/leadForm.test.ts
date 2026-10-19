import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { fr } from "../src/i18n/fr";
import {
  LEAD_ROLES,
  SCHOOL_TYPES,
  STUDENT_RANGES,
  buildLeadPayload,
  buildWhatsappMessage,
  completeQuote,
  fieldErrorMessage,
  fieldErrorsFromServer,
  newRequestId,
  normalizePhone,
  parseQuoteParams,
  remainingDelayMs,
  studentRangeFromCount,
  validateLeadForm,
  type LeadFormValues,
} from "../src/lib/leadForm";

// Mêmes valeurs que `valid()` de backend/functions/test/leadValidation.test.js.
const validValues: LeadFormValues = {
  fullName: "  Marie   Ngo ",
  role: "directeur",
  schoolName: "Collège Saint-Joseph d'Ébolowa",
  city: "Ebolowa",
  schoolType: "secondaire",
  studentRange: "301-800",
  interests: ["pedagogie", "pedagogie"],
  phone: "6 99 12 34 56",
  email: "",
  message: "",
  consent: true,
  website: "",
};

const empty: LeadFormValues = {
  fullName: "",
  role: "",
  schoolName: "",
  city: "",
  schoolType: "",
  studentRange: "",
  interests: [],
  phone: "",
  email: "",
  message: "",
  consent: false,
  website: "",
};

// Le même tableau que backend/functions/test/leadValidation.test.js (tableau de la Tâche 2).
describe("normalizePhone", () => {
  it.each([
    ["6 99 12 34 56", "+237699123456"],
    ["+237 699-12-34-56", "+237699123456"],
    ["00237699123456", "+237699123456"],
    ["237699123456", "+237699123456"],
    ["222 23 45 67", "+237222234567"],
    ["+33 6 12 34 56 78", "+33612345678"],
    ["12345", null],
    ["+237 799123456", null],
    ["", null],
  ])("%j → %j", (raw, out) => expect(normalizePhone(raw)).toBe(out));

  // Les limites du serveur (même liste que son second tableau).
  it.each([
    ["(+237) 699.12.34.56", "+237699123456"],
    ["+237 222 23 45 67", "+237222234567"],
    ["00 33 6 12 34 56 78", "+33612345678"],
    ["699  12 34 56", "+237699123456"], // espaces insécables
    ["  699123456  ", "+237699123456"],
    ["+12345678", "+12345678"], // 8 chiffres : minimum international
    ["+123456789012345", "+123456789012345"], // 15 chiffres : maximum international
    ["+1234567", null],
    ["+1234567890123456", null],
    ["+2376991234567", null], // +237 suivi de trop de chiffres : jamais traité comme international
    ["+23769912345", null],
    ["237799123456", null],
    ["799123456", null],
    ["0699123456", null],
    ["69912345", null],
    ["++237699123456", null],
    ["699+123456", null],
    ["699 12 34 5x", null],
    ["00", null],
  ])("limites %j → %j", (raw, out) => expect(normalizePhone(raw)).toBe(out));

  it("une valeur qui n'est pas une chaîne est refusée", () => {
    expect(normalizePhone(699123456 as unknown as string)).toBeNull();
    expect(normalizePhone(null as unknown as string)).toBeNull();
    expect(normalizePhone(undefined as unknown as string)).toBeNull();
  });
});

describe("validateLeadForm", () => {
  it("un formulaire complet et valide n'a aucune erreur", () => {
    expect(validateLeadForm(validValues)).toEqual({});
  });

  it("un formulaire vide signale les 8 champs obligatoires", () => {
    expect(validateLeadForm(empty)).toEqual({
      fullName: "required",
      role: "required",
      schoolName: "required",
      city: "required",
      schoolType: "required",
      studentRange: "required",
      phone: "required",
      consent: "required",
    });
  });

  it("un téléphone invalide ne signale que le téléphone", () => {
    expect(validateLeadForm({ ...validValues, phone: "12345" })).toEqual({ phone: "invalid" });
  });

  it("un numéro en +237 incorrect n'est jamais accepté comme international", () => {
    expect(validateLeadForm({ ...validValues, phone: "+237 799123456" })).toEqual({ phone: "invalid" });
  });

  it("espaces seuls : obligatoire ; trop court ; trop long (mêmes limites que le serveur)", () => {
    expect(validateLeadForm({ ...validValues, fullName: "  \t " })).toEqual({ fullName: "required" });
    expect(validateLeadForm({ ...validValues, fullName: "A" })).toEqual({ fullName: "too_short" });
    expect(validateLeadForm({ ...validValues, fullName: "Ab" })).toEqual({});
    expect(validateLeadForm({ ...validValues, fullName: "a".repeat(80) })).toEqual({});
    expect(validateLeadForm({ ...validValues, fullName: "a".repeat(81) })).toEqual({ fullName: "too_long" });
    expect(validateLeadForm({ ...validValues, schoolName: "a".repeat(121) })).toEqual({
      schoolName: "too_long",
    });
    expect(validateLeadForm({ ...validValues, schoolName: "a".repeat(120) })).toEqual({});
    expect(validateLeadForm({ ...validValues, city: "B" })).toEqual({ city: "too_short" });
    expect(validateLeadForm({ ...validValues, city: "a".repeat(81) })).toEqual({ city: "too_long" });
  });

  it("la longueur est mesurée après nettoyage des espaces", () => {
    // 2 lettres séparées par beaucoup d'espaces : « A B » après réduction, donc 3 caractères.
    expect(validateLeadForm({ ...validValues, fullName: `A${" ".repeat(200)}B` })).toEqual({});
    // 80 lettres entourées d'espaces : « trim » avant le contrôle de longueur.
    expect(validateLeadForm({ ...validValues, fullName: ` ${"a".repeat(80)} ` })).toEqual({});
  });

  it("les listes fermées : valeur inconnue = invalid, vide = required", () => {
    expect(validateLeadForm({ ...validValues, role: "president" })).toEqual({ role: "invalid" });
    expect(validateLeadForm({ ...validValues, schoolType: "maternelle" })).toEqual({
      schoolType: "invalid",
    });
    expect(validateLeadForm({ ...validValues, studentRange: "10" })).toEqual({ studentRange: "invalid" });
    for (const role of ["fondateur", "directeur", "censeur", "econome", "autre"]) {
      expect(validateLeadForm({ ...validValues, role })).toEqual({});
    }
    for (const schoolType of ["primaire", "secondaire", "superieur"]) {
      expect(validateLeadForm({ ...validValues, schoolType })).toEqual({});
    }
    for (const studentRange of ["0-50", "51-300", "301-800", "801-2000", "2000+"]) {
      expect(validateLeadForm({ ...validValues, studentRange })).toEqual({});
    }
  });

  it("une valeur qui n'est pas une chaîne est invalide ; null et undefined sont « required »", () => {
    const bad = (patch: Record<string, unknown>) =>
      ({ ...validValues, ...patch }) as unknown as LeadFormValues;
    expect(validateLeadForm(bad({ fullName: 42 }))).toEqual({ fullName: "invalid" });
    expect(validateLeadForm(bad({ role: 7 }))).toEqual({ role: "invalid" });
    expect(validateLeadForm(bad({ phone: 699123456 }))).toEqual({ phone: "invalid" });
    expect(validateLeadForm(bad({ city: null }))).toEqual({ city: "required" });
    expect(validateLeadForm(bad({ schoolName: undefined }))).toEqual({ schoolName: "required" });
  });

  it("e-mail : facultatif, format et longueur", () => {
    expect(validateLeadForm({ ...validValues, email: "   " })).toEqual({});
    expect(validateLeadForm({ ...validValues, email: " Marie.Ngo@Example.COM " })).toEqual({});
    expect(validateLeadForm({ ...validValues, email: "marie" })).toEqual({ email: "invalid" });
    expect(validateLeadForm({ ...validValues, email: "marie@ngo" })).toEqual({ email: "invalid" });
    expect(validateLeadForm({ ...validValues, email: "a b@c.d" })).toEqual({ email: "invalid" });
    const long = `${"a".repeat(120 - "@x.fr".length)}@x.fr`;
    expect(long).toHaveLength(120);
    expect(validateLeadForm({ ...validValues, email: long })).toEqual({});
    expect(validateLeadForm({ ...validValues, email: `a${long}` })).toEqual({ email: "too_long" });
  });

  it("message : facultatif, 1000 caractères au plus", () => {
    expect(validateLeadForm({ ...validValues, message: "a".repeat(1000) })).toEqual({});
    expect(validateLeadForm({ ...validValues, message: "a".repeat(1001) })).toEqual({
      message: "too_long",
    });
    // Les retours à la ligne sont conservés mais les espaces autour d'eux disparaissent.
    expect(validateLeadForm({ ...validValues, message: `${"a".repeat(999)}  \n  ` })).toEqual({});
  });

  it("centres d'intérêt : espaces connus seulement", () => {
    expect(validateLeadForm({ ...validValues, interests: [] })).toEqual({});
    expect(validateLeadForm({ ...validValues, interests: ["pedagogie", "finances", "pilotage"] })).toEqual({});
    expect(
      validateLeadForm({ ...validValues, interests: ["compta"] as unknown as LeadFormValues["interests"] }),
    ).toEqual({ interests: "invalid" });
    expect(
      validateLeadForm({ ...validValues, interests: "pedagogie" as unknown as LeadFormValues["interests"] }),
    ).toEqual({ interests: "invalid" });
  });

  it("consentement : seule la valeur true est acceptée", () => {
    expect(validateLeadForm({ ...validValues, consent: false })).toEqual({ consent: "required" });
    expect(
      validateLeadForm({ ...validValues, consent: "true" as unknown as boolean }),
    ).toEqual({ consent: "required" });
  });
});

describe("buildLeadPayload", () => {
  const ctx = {
    locale: "en" as const,
    sourcePage: "/en/pricing",
    elapsedMs: 5000,
    requestId: "id-1",
    quote: null,
  };

  it("reprend le contexte et le champ piège", () => {
    const p = buildLeadPayload(validValues, ctx);
    expect(p).toMatchObject({
      requestId: "id-1",
      elapsedMs: 5000,
      website: "",
      locale: "en",
      sourcePage: "/en/pricing",
      quote: null,
      consent: true,
    });
  });

  it("envoie des valeurs nettoyées comme le fait le serveur", () => {
    const p = buildLeadPayload(
      {
        ...validValues,
        fullName: "  Marie \t  Ngo ",
        role: " directeur ",
        phone: "6 99 12 34 56",
        email: "  Marie.Ngo@Example.COM ",
        message: "  Bonjour  \r\n\r\n  merci \n",
        interests: ["pilotage", "pedagogie", "pedagogie"],
      },
      ctx,
    );
    expect(p.fullName).toBe("Marie Ngo");
    expect(p.role).toBe("directeur");
    expect(p.phone).toBe("+237699123456");
    expect(p.email).toBe("marie.ngo@example.com");
    expect(p.message).toBe("Bonjour\n\nmerci");
    // Sans doublon, dans l'ordre canonique des espaces.
    expect(p.interests).toEqual(["pedagogie", "pilotage"]);
  });

  it("e-mail et message vides valent null", () => {
    const p = buildLeadPayload({ ...validValues, email: "  ", message: " \n " }, ctx);
    expect(p.email).toBeNull();
    expect(p.message).toBeNull();
  });

  it("transmet le devis du calculateur", () => {
    const quote = { students: 420, espaces: ["pedagogie", "finances"] as const, period: "annee" as const };
    const p = buildLeadPayload(validValues, { ...ctx, quote: { ...quote, espaces: [...quote.espaces] } });
    expect(p.quote).toEqual({ students: 420, espaces: ["pedagogie", "finances"], period: "annee" });
  });

  it("envoie le délai mesuré par le navigateur, jamais un horodatage", () => {
    const p = buildLeadPayload(validValues, ctx);
    expect(p.elapsedMs).toBe(5000);
    expect("renderedAt" in p).toBe(false);
  });

  it("n'envoie que les champs attendus par le serveur", () => {
    expect(Object.keys(buildLeadPayload(validValues, ctx)).sort()).toEqual(
      [
        "city",
        "consent",
        "elapsedMs",
        "email",
        "fullName",
        "interests",
        "locale",
        "message",
        "phone",
        "quote",
        "requestId",
        "role",
        "schoolName",
        "schoolType",
        "sourcePage",
        "studentRange",
        "website",
      ].sort(),
    );
  });
});

describe("parseQuoteParams", () => {
  it("lit les trois paramètres du calculateur", () => {
    expect(parseQuoteParams("?eleves=420&espaces=pedagogie,finances&periode=annee")).toEqual({
      students: 420,
      espaces: ["pedagogie", "finances"],
      period: "annee",
    });
  });

  it("ignore des paramètres invalides", () => {
    expect(parseQuoteParams("?eleves=abc&espaces=compta&periode=mois")).toEqual({});
    expect(parseQuoteParams("")).toEqual({});
    expect(parseQuoteParams("?autre=1")).toEqual({});
  });

  it("garde séparément ce qui est valide", () => {
    expect(parseQuoteParams("?eleves=120&espaces=compta&periode=trimestre")).toEqual({
      students: 120,
      period: "trimestre",
    });
    expect(parseQuoteParams("eleves=0")).toEqual({});
    expect(parseQuoteParams("?eleves=100001")).toEqual({});
    expect(parseQuoteParams("?eleves=100000")).toEqual({ students: 100000 });
  });

  it("espaces : inconnus écartés, doublons supprimés, ordre canonique", () => {
    expect(parseQuoteParams("?espaces=pilotage,compta,pedagogie,pilotage")).toEqual({
      espaces: ["pedagogie", "pilotage"],
    });
  });
});

describe("completeQuote", () => {
  it("n'existe que si les trois paramètres sont présents", () => {
    expect(completeQuote({ students: 420, espaces: ["pedagogie"], period: "annee" })).toEqual({
      students: 420,
      espaces: ["pedagogie"],
      period: "annee",
    });
    expect(completeQuote({ students: 420, espaces: ["pedagogie"] })).toBeNull();
    expect(completeQuote({ students: 420, period: "annee" })).toBeNull();
    expect(completeQuote({ espaces: ["pedagogie"], period: "annee" })).toBeNull();
    expect(completeQuote({})).toBeNull();
  });
});

describe("studentRangeFromCount", () => {
  it.each([
    [1, "0-50"],
    [50, "0-50"],
    [51, "51-300"],
    [300, "51-300"],
    [301, "301-800"],
    [800, "301-800"],
    [801, "801-2000"],
    [2000, "801-2000"],
    [2001, "2000+"],
  ])("%i → %s", (n, range) => expect(studentRangeFromCount(n)).toBe(range));
});

describe("fieldErrorsFromServer", () => {
  it("reprend les champs connus", () => {
    expect(fieldErrorsFromServer({ phone: "invalid", consent: "required" })).toEqual({
      errors: { phone: "invalid", consent: "required" },
      unknown: false,
    });
  });

  it("signale les clés inconnues (_body, requestId…) et les codes inconnus", () => {
    expect(fieldErrorsFromServer({ _body: "invalid" })).toEqual({ errors: {}, unknown: true });
    expect(fieldErrorsFromServer({ requestId: "invalid", city: "too_short" })).toEqual({
      errors: { city: "too_short" },
      unknown: true,
    });
    expect(fieldErrorsFromServer({ city: "weird" })).toEqual({ errors: {}, unknown: true });
  });

  it("une réponse sans objet `fields` est une erreur inconnue", () => {
    for (const raw of [undefined, null, "x", 3, ["phone"]]) {
      expect(fieldErrorsFromServer(raw)).toEqual({ errors: {}, unknown: true });
    }
  });
});

describe("fieldErrorMessage", () => {
  const errors = {
    required: "Obligatoire.",
    too_short: "Au moins {min} caractères.",
    too_long: "{max} caractères au plus.",
    invalid: "Invalide.",
  };
  const overrides = { phone: { invalid: "Numéro invalide." }, consent: { required: "Cochez la case." } };

  it("insère les limites du champ", () => {
    expect(fieldErrorMessage("fullName", "too_short", errors, overrides)).toBe("Au moins 2 caractères.");
    expect(fieldErrorMessage("schoolName", "too_long", errors, overrides)).toBe("120 caractères au plus.");
    expect(fieldErrorMessage("message", "too_long", errors, overrides)).toBe("1000 caractères au plus.");
  });

  it("préfère le message propre au champ", () => {
    expect(fieldErrorMessage("phone", "invalid", errors, overrides)).toBe("Numéro invalide.");
    expect(fieldErrorMessage("consent", "required", errors, overrides)).toBe("Cochez la case.");
    expect(fieldErrorMessage("phone", "required", errors, overrides)).toBe("Obligatoire.");
    expect(fieldErrorMessage("city", "invalid", errors, overrides)).toBe("Invalide.");
  });
});

describe("buildWhatsappMessage", () => {
  const base = "Bonjour, je souhaite une démo de Novaskul pour mon établissement.";
  const template = "Établissement : {school}";

  it("ajoute le nom de l'école saisi", () => {
    expect(buildWhatsappMessage(base, template, "  Collège   Saint-Joseph ")).toBe(
      `${base} Établissement : Collège Saint-Joseph`,
    );
  });

  it("sans nom d'école, le message de base est inchangé", () => {
    expect(buildWhatsappMessage(base, template, "   ")).toBe(base);
    expect(buildWhatsappMessage(base, template, "")).toBe(base);
  });

  it("limite le nom à 120 caractères", () => {
    const message = buildWhatsappMessage(base, template, "a".repeat(300));
    expect(message).toBe(`${base} Établissement : ${"a".repeat(120)}`);
  });
});

describe("remainingDelayMs", () => {
  it("attend le reste des 3 s si le formulaire est trop récent", () => {
    expect(remainingDelayMs(0)).toBe(3000);
    expect(remainingDelayMs(1000)).toBe(2000);
    expect(remainingDelayMs(2999.5)).toBeCloseTo(0.5);
  });

  it("n'attend pas à partir de 3 s", () => {
    expect(remainingDelayMs(3000)).toBe(0);
    expect(remainingDelayMs(60_000)).toBe(0);
  });
});

describe("newRequestId", () => {
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it("produit un UUID v4", () => {
    const a = newRequestId();
    expect(a).toMatch(UUID_V4);
    expect(newRequestId()).not.toBe(a);
  });

  it("sans crypto.randomUUID (page en HTTP), retombe sur getRandomValues", () => {
    const real = globalThis.crypto;
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: { getRandomValues: real.getRandomValues.bind(real) },
    });
    try {
      expect(newRequestId()).toMatch(UUID_V4);
    } finally {
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: real });
    }
  });
});

describe("textes du formulaire", () => {
  it("messages de la spec §7.6", () => {
    expect(fr.form.thanks.title).toBe("Merci, nous vous rappelons sous 24 h ouvrées.");
    expect(fr.form.status.rateLimited).toBe(
      "Trop de demandes envoyées. Réessayez plus tard ou écrivez-nous sur WhatsApp.",
    );
    expect(fr.form.fields.consent).toBe("J’accepte d’être recontacté");
    expect(fr.form.fields.phoneHint).toBe("Ex. 6 99 12 34 56 ou +237 6 99 12 34 56");
  });

  it("une étiquette par option, dans les deux langues", () => {
    for (const dict of [fr, en]) {
      expect(Object.keys(dict.form.roles)).toEqual([...LEAD_ROLES]);
      expect(Object.keys(dict.form.schoolTypes)).toEqual([...SCHOOL_TYPES]);
      expect(Object.keys(dict.form.studentRanges).sort()).toEqual([...STUDENT_RANGES].sort());
    }
  });

  it("fonctions en anglais : celles de la politique de confidentialité", () => {
    expect(Object.values(en.form.roles)).toEqual([
      "Founder",
      "Principal",
      "Vice-principal",
      "Bursar",
      "Other",
    ]);
  });

  it("message de secours : l'e-mail de contact y a sa place, dans les deux langues", () => {
    for (const dict of [fr, en]) expect(dict.form.fallback).toContain("{email}");
  });

  it("champ piège : étiquette neutre, sans « site web » que les remplissages automatiques ciblent", () => {
    expect(fr.form.fields.honeypot).toBe("Ne pas remplir");
    expect(en.form.fields.honeypot).toBe("Leave empty");
  });

  it("chaque code d'erreur a un message, et {min} / {max} sont dans les bons", () => {
    for (const dict of [fr, en]) {
      expect(Object.keys(dict.form.errors).sort()).toEqual(["invalid", "required", "too_long", "too_short"]);
      expect(dict.form.errors.too_short).toContain("{min}");
      expect(dict.form.errors.too_long).toContain("{max}");
    }
  });
});

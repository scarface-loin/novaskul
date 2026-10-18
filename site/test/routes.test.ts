import { describe, expect, it } from "vitest";
import {
  alternatePath,
  localeForPath,
  pathFor,
  routeIdForPath,
  routes,
  type RouteId,
} from "../src/i18n/routes";

const TABLE: [RouteId, string, string][] = [
  ["home", "/", "/en"],
  ["pedagogie", "/espaces/pedagogie", "/en/spaces/academics"],
  ["finances", "/espaces/finances", "/en/spaces/finance"],
  ["pilotage", "/espaces/pilotage", "/en/spaces/insights"],
  ["tarifs", "/tarifs", "/en/pricing"],
  ["demo", "/demo", "/en/demo"],
  ["demoMerci", "/demo/merci", "/en/demo/thanks"],
  ["mentions", "/mentions-legales", "/en/legal-notice"],
  ["confidentialite", "/confidentialite", "/en/privacy"],
  ["cgv", "/cgv", "/en/terms"],
];

describe("pathFor", () => {
  it.each(TABLE)("%s : %s / %s", (id, fr, en) => {
    expect(pathFor(id, "fr")).toBe(fr);
    expect(pathFor(id, "en")).toBe(en);
  });

  it("couvre exactement les 10 routes de la spec §5", () => {
    expect(Object.keys(routes).sort()).toEqual(TABLE.map(([id]) => id).sort());
  });
});

describe("alternatePath", () => {
  it("traduit un chemin FR vers EN et inversement", () => {
    expect(alternatePath("/tarifs", "en")).toBe("/en/pricing");
    expect(alternatePath("/en/pricing", "fr")).toBe("/tarifs");
  });

  it("ignore un slash final et une extension .html", () => {
    expect(alternatePath("/tarifs/", "en")).toBe("/en/pricing");
    expect(alternatePath("/tarifs.html", "en")).toBe("/en/pricing");
    expect(alternatePath("/en/pricing/", "fr")).toBe("/tarifs");
    expect(alternatePath("/en/pricing.html", "fr")).toBe("/tarifs");
  });

  it("renvoie l'accueil de la langue cible pour une route inconnue", () => {
    expect(alternatePath("/foo", "en")).toBe("/en");
    expect(alternatePath("/en/foo", "fr")).toBe("/");
  });

  it("gère l'accueil dans les deux langues", () => {
    expect(alternatePath("/", "en")).toBe("/en");
    expect(alternatePath("/en", "fr")).toBe("/");
    expect(alternatePath("/en/", "fr")).toBe("/");
    expect(alternatePath("/index.html", "en")).toBe("/en");
  });
});

describe("routeIdForPath", () => {
  it("retrouve l'identifiant d'une route dans chaque langue", () => {
    expect(routeIdForPath("/demo/merci")).toBe("demoMerci");
    expect(routeIdForPath("/en/demo/thanks")).toBe("demoMerci");
    expect(routeIdForPath("/")).toBe("home");
    expect(routeIdForPath("/en")).toBe("home");
  });

  it("renvoie null pour un chemin inconnu", () => {
    expect(routeIdForPath("/foo")).toBeNull();
    expect(routeIdForPath("/en/espaces/pedagogie")).toBeNull();
  });
});

describe("localeForPath", () => {
  it("vaut 'en' seulement pour /en et ses sous-chemins", () => {
    expect(localeForPath("/en")).toBe("en");
    expect(localeForPath("/en/pricing")).toBe("en");
  });

  it("ne confond pas un slug français commençant par « en »", () => {
    expect(localeForPath("/enseignants")).toBe("fr");
    expect(localeForPath("/")).toBe("fr");
    expect(localeForPath("/tarifs")).toBe("fr");
  });
});

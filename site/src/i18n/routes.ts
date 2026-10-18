export type Locale = "fr" | "en";

export type RouteId =
  | "home"
  | "pedagogie"
  | "finances"
  | "pilotage"
  | "tarifs"
  | "demo"
  | "demoMerci"
  | "mentions"
  | "confidentialite"
  | "cgv";

export const locales: readonly Locale[] = ["fr", "en"];
export const defaultLocale: Locale = "fr";

/**
 * Table des routes (spec vitrine §5) : slugs traduits, sans slash final. Source unique pour la
 * navigation, le sélecteur de langue, les balises `hreflang` et le sitemap.
 */
export const routes: Record<RouteId, Record<Locale, string>> = {
  home: { fr: "/", en: "/en" },
  pedagogie: { fr: "/espaces/pedagogie", en: "/en/spaces/academics" },
  finances: { fr: "/espaces/finances", en: "/en/spaces/finance" },
  pilotage: { fr: "/espaces/pilotage", en: "/en/spaces/insights" },
  tarifs: { fr: "/tarifs", en: "/en/pricing" },
  demo: { fr: "/demo", en: "/en/demo" },
  demoMerci: { fr: "/demo/merci", en: "/en/demo/thanks" },
  mentions: { fr: "/mentions-legales", en: "/en/legal-notice" },
  confidentialite: { fr: "/confidentialite", en: "/en/privacy" },
  cgv: { fr: "/cgv", en: "/en/terms" },
};

export function pathFor(id: RouteId, locale: Locale): string {
  return routes[id][locale];
}

/**
 * Ramène un chemin à la forme de la table : ni requête ni ancre, ni `.html` final (sortie
 * `build.format: 'file'`), ni `/index`, ni slash final (sauf la racine).
 */
function normalizePath(pathname: string): string {
  let path = pathname.split(/[?#]/)[0] ?? "";
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\.html$/, "").replace(/\/index$/, "");
  path = path.replace(/\/+$/, "");
  return path === "" ? "/" : path;
}

const routeIdByPath = new Map<string, RouteId>();
for (const id of Object.keys(routes) as RouteId[]) {
  for (const locale of locales) routeIdByPath.set(routes[id][locale], id);
}

export function routeIdForPath(pathname: string): RouteId | null {
  return routeIdByPath.get(normalizePath(pathname)) ?? null;
}

/** `'en'` seulement pour `/en` ou un chemin commençant par `/en/` (pas pour `/enseignants`). */
export function localeForPath(pathname: string): Locale {
  const path = normalizePath(pathname);
  return path === "/en" || path.startsWith("/en/") ? "en" : "fr";
}

/** Équivalent du chemin dans l'autre langue ; une route inconnue renvoie l'accueil de la cible. */
export function alternatePath(pathname: string, target: Locale): string {
  const id = routeIdForPath(pathname);
  return id === null ? routes.home[target] : routes[id][target];
}

import {
  ESPACES,
  computeQuote,
  defaultPricing,
  type EspaceId,
  type Period,
  type Quote,
  type TierId,
} from "@nova-school/pricing";
import { pathFor, type Locale } from "../i18n/routes";

/**
 * Logique pure de la page tarifs (grille et calculateur) : analyse de la saisie, formatage des
 * montants, lien vers la démo. Aucun accès au DOM, pour rester testable ; le `<script>` du
 * calculateur (`PricingCalculator.astro`) se contente de brancher les événements.
 */

/** Nombre d'élèves maximal accepté par le calculateur. */
export const MAX_STUDENTS = 100000;

/**
 * Nombre d'élèves saisi : espaces simples et insécables (U+00A0, U+202F) ignorés, entier de 1 à
 * `MAX_STUDENTS`. Toute autre saisie (vide, décimale, signe, lettres) donne `null`.
 */
export function parseStudents(raw: string): number | null {
  const digits = raw.replace(/[\s\u00a0\u202f]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const value = Number(digits);
  return value >= 1 && value <= MAX_STUDENTS ? value : null;
}

const numberFormats: Record<Locale, Intl.NumberFormat> = {
  fr: new Intl.NumberFormat("fr-FR"),
  en: new Intl.NumberFormat("en-US"),
};

/** Nombre avec le séparateur de milliers de la langue (« 112 200 » / « 112,200 »). */
export function formatNumber(value: number, locale: Locale): string {
  return numberFormats[locale].format(value);
}

/** Montant en francs CFA : « 112 200 FCFA » / « 112,200 FCFA ». */
export function formatXaf(amount: number, locale: Locale): string {
  return `${formatNumber(amount, locale)} FCFA`;
}

/** Remplace les jetons `{nom}` d'un texte du dictionnaire ; un jeton inconnu reste tel quel. */
export function fillTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

/**
 * `computeQuote` ne contrôle pas la période (tout ce qui n'est pas « annee » est trimestriel) :
 * on ne transmet donc jamais autre chose que `'trimestre'` ou `'annee'`.
 */
export function normalizePeriod(value: string | null | undefined): Period {
  return value === "annee" ? "annee" : "trimestre";
}

export type CalculatorResult =
  | { status: "invalid" }
  | { status: "no-espace" }
  | { status: "ok"; students: number; quote: Quote };

/** De la saisie brute au devis, sans jamais lever d'exception (le calculateur reste affichable). */
export function evaluateInput(
  rawStudents: string,
  espaces: readonly EspaceId[],
  period: Period,
): CalculatorResult {
  const students = parseStudents(rawStudents);
  if (students === null) return { status: "invalid" };
  // Ordre canonique, valeurs inconnues écartées : `computeQuote` lèverait une RangeError.
  const chosen = ESPACES.filter((id) => espaces.includes(id));
  if (chosen.length === 0) return { status: "no-espace" };
  const quote = computeQuote({ students, espaces: chosen, period: normalizePeriod(period) });
  return { status: "ok", students, quote };
}

export interface TierBounds {
  /** Plus petit effectif du palier. */
  min: number;
  /** Plus grand effectif du palier ; `null` = sans limite. */
  max: number | null;
}

/** Bornes d'un palier : il commence à l'effectif qui suit le maximum du palier précédent. */
export function tierBounds(tierId: TierId): TierBounds {
  const tiers = defaultPricing.tiers;
  const index = tiers.findIndex((tier) => tier.id === tierId);
  if (index < 0) throw new RangeError(`Palier inconnu : ${tierId}`);
  const previousMax = index > 0 ? tiers[index - 1].maxStudents : null;
  return { min: previousMax === null ? 1 : previousMax + 1, max: tiers[index].maxStudents };
}

export interface TierRangeCopy {
  /** « Jusqu’à {max} élèves » */
  upTo: string;
  /** « {min} à {max} élèves » */
  range: string;
  /** « Plus de {max} élèves » : {max} est le dernier effectif du palier précédent. */
  moreThan: string;
}

/** Fourchette d'effectif d'un palier, dans la langue demandée. */
export function tierRangeLabel(tierId: TierId, copy: TierRangeCopy, locale: Locale): string {
  const { min, max } = tierBounds(tierId);
  if (max === null) return fillTemplate(copy.moreThan, { max: formatNumber(min - 1, locale) });
  if (min === 1) return fillTemplate(copy.upTo, { max: formatNumber(max, locale) });
  return fillTemplate(copy.range, { min: formatNumber(min, locale), max: formatNumber(max, locale) });
}

/**
 * Lien du bouton « Demander une démo avec cette offre » : la page démo (tâche 12) lit ces trois
 * paramètres, identiques dans les deux langues. Espaces dans l'ordre canonique.
 */
export function demoUrlFromQuote(
  locale: Locale,
  quote: { students: number; espaces: readonly EspaceId[]; period: Period },
): string {
  const params = new URLSearchParams({
    eleves: String(quote.students),
    espaces: ESPACES.filter((id) => quote.espaces.includes(id)).join(","),
    periode: quote.period,
  });
  return `${pathFor("demo", locale)}?${params.toString()}`;
}

/** Textes du calculateur, préparés côté serveur (`calculatorCopy.ts`) puis transmis au navigateur. */
export interface CalculatorCopy {
  /** « Indiquez un nombre d’élèves entre 1 et 100 000 » (jeton `{max}` déjà remplacé). */
  studentsInvalid: string;
  /** « Palier : {name} · {range} » */
  tierLine: string;
  espacesMin: string;
  /** « / trimestre » */
  perTrimestre: string;
  /** « / année scolaire » */
  perAnnee: string;
  /** « Vous économisez {amount} » */
  savings: string;
  /** Mention des frais de transaction (neutre tant que Mobile Money n'est pas en ligne). */
  fees: string;
  freeLabel: string;
  freeNote: string;
  devisLabel: string;
  devisNote: string;
  tiers: Record<TierId, string>;
  range: TierRangeCopy;
}

export interface CalculatorConfig {
  locale: Locale;
  copy: CalculatorCopy;
}

/** Ce que le calculateur affiche pour un devis ; une chaîne vide = ligne absente. */
export interface QuoteView {
  /** Nom du palier (« Essentiel ») ; vide pour « Sur devis », déjà affiché en grand. */
  tierName: string;
  /** « Palier : Essentiel · 51 à 300 élèves » */
  tierLine: string;
  /** Montant en grand : « 112 200 FCFA », « Gratuit » ou « Sur devis ». */
  total: string;
  /** « / trimestre » ou « / année scolaire » (montants seulement). */
  suffix: string;
  /** Explication sous le total (palier gratuit, palier sur devis). */
  note: string;
  /** « Vous économisez … », seulement si les économies sont supérieures à 0. */
  savings: string;
  /** Mention des frais, pour les montants seulement. */
  fees: string;
}

export function describeQuote(quote: Quote, copy: CalculatorCopy, locale: Locale): QuoteView {
  const tierName = copy.tiers[quote.tierId];
  const tierLine = fillTemplate(copy.tierLine, {
    name: tierName,
    range: tierRangeLabel(quote.tierId, copy.range, locale),
  });
  const base = { tierName, tierLine, suffix: "", note: "", savings: "", fees: "" };

  switch (quote.kind) {
    case "free":
      return { ...base, total: copy.freeLabel, note: copy.freeNote };
    case "devis":
      return { ...base, tierName: "", total: copy.devisLabel, note: copy.devisNote };
    case "priced":
      return {
        ...base,
        total: formatXaf(quote.total, locale),
        suffix: quote.period === "annee" ? copy.perAnnee : copy.perTrimestre,
        savings:
          quote.savings > 0
            ? fillTemplate(copy.savings, { amount: formatXaf(quote.savings, locale) })
            : "",
        fees: copy.fees,
      };
  }
}

import { defaultPricing } from "@nova-school/pricing";
import { site } from "../config/site";
import { t } from "../i18n";
import type { Locale } from "../i18n/routes";
import { fillTemplate, formatNumber, MAX_STUDENTS, type CalculatorCopy } from "./calculator";

/**
 * Textes du calculateur pour une langue, tirés du dictionnaire. Côté serveur seulement (le
 * dictionnaire entier n'a pas à partir dans le script du navigateur, qui reçoit ce seul objet).
 */
export function buildCalculatorCopy(locale: Locale): CalculatorCopy {
  const shared = t(locale).pricing;
  const calc = shared.calculator;
  const format = (value: number) => formatNumber(value, locale);

  const freeMax = defaultPricing.tiers.find((tier) => tier.free)?.maxStudents ?? 0;
  const largestMax = Math.max(...defaultPricing.tiers.map((tier) => tier.maxStudents ?? 0));

  return {
    studentsInvalid: fillTemplate(calc.studentsInvalid, { max: format(MAX_STUDENTS) }),
    tierLine: calc.tierLine,
    espacesMin: calc.espacesMin,
    perTrimestre: shared.perTrimestre,
    perAnnee: shared.perAnnee,
    savings: calc.savings,
    // Aucune mention de Mobile Money tant que le paiement n'est pas en ligne.
    fees: site.mobileMoneyLive ? shared.fees.mobileMoney : shared.fees.neutral,
    freeLabel: shared.free,
    freeNote: fillTemplate(calc.freeNote, { max: format(freeMax) }),
    devisLabel: shared.tiers.sur_devis.name,
    devisNote: fillTemplate(calc.devisNote, { max: format(largestMax) }),
    tiers: {
      decouverte: shared.tiers.decouverte.name,
      essentiel: shared.tiers.essentiel.name,
      etablissement: shared.tiers.etablissement.name,
      grand: shared.tiers.grand.name,
      sur_devis: shared.tiers.sur_devis.name,
    },
    range: { upTo: shared.upTo, range: shared.range, moreThan: shared.moreThan },
  };
}

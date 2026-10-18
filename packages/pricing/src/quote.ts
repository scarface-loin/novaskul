import { defaultPricing, ESPACES } from './config';
import type { EspaceId, Period, PricingConfig, Tier } from './config';

export type Quote =
  | { kind: 'free'; tierId: 'decouverte' }
  | { kind: 'devis'; tierId: 'sur_devis' }
  | {
      kind: 'priced';
      tierId: 'essentiel' | 'etablissement' | 'grand';
      period: Period;
      lines: { espace: EspaceId; perTrimestre: number }[];
      /** Prix sans aucune remise sur la période, en FCFA. */
      fullPrice: number;
      /** Prix à payer après remises, arrondi à `roundTo`, en FCFA. */
      total: number;
      savings: number;
    };

export interface QuoteInput {
  students: number;
  espaces: EspaceId[];
  period: Period;
}

/** Palier = premier palier dont `maxStudents` ≥ `students` (bornes incluses). */
export function tierForStudents(students: number, config: PricingConfig = defaultPricing): Tier {
  if (!Number.isInteger(students) || students < 1) {
    throw new RangeError(`Nombre d'élèves invalide : ${students} (entier ≥ 1 attendu)`);
  }
  const tier = config.tiers.find((t) => t.maxStudents === null || t.maxStudents >= students);
  if (!tier) throw new RangeError(`Aucun palier pour ${students} élèves`);
  return tier;
}

/**
 * Plus petit prix par trimestre parmi les espaces du palier : `0` si le palier
 * est gratuit, `null` s'il est sur devis.
 */
export function startingPrice(tier: Tier): number | null {
  if (tier.free) return 0;
  if (tier.prices === null) return null;
  return Math.min(...Object.values(tier.prices));
}

export function computeQuote(input: QuoteInput, config: PricingConfig = defaultPricing): Quote {
  const { students, espaces, period } = input;
  const tier = tierForStudents(students, config);

  if (espaces.length === 0) throw new RangeError('Au moins un espace est requis');
  if (new Set(espaces).size !== espaces.length) throw new RangeError('Espaces en double');
  const unknown = espaces.find((e) => !ESPACES.includes(e));
  if (unknown !== undefined) throw new RangeError(`Espace inconnu : ${unknown}`);

  if (tier.free) return { kind: 'free', tierId: 'decouverte' };
  const prices = tier.prices;
  if (prices === null) return { kind: 'devis', tierId: 'sur_devis' };

  const chosen = ESPACES.filter((e) => espaces.includes(e));
  const lines = chosen.map((espace) => ({ espace, perTrimestre: prices[espace] }));
  const base = lines.reduce((sum, l) => sum + l.perTrimestre, 0);
  const fullPrice = base * (period === 'annee' ? config.trimestresParAn : 1);

  // Calcul en entiers : les remises décimales (ex. 0.15) donnent des produits flottants
  // inexacts (45000 × 3 × 0.85 = 114749,999…), qui feraient basculer l'arrondi d'une demi-valeur.
  const packPct = chosen.length === ESPACES.length ? 100 - toPercent(config.packDiscount) : 100;
  const periodPct =
    period === 'annee' ? config.trimestresParAn * (100 - toPercent(config.annualDiscount)) : 100;
  const discounted = (base * packPct * periodPct) / 10000;
  const total = Math.round(discounted / config.roundTo) * config.roundTo;

  return {
    kind: 'priced',
    tierId: tier.id as 'essentiel' | 'etablissement' | 'grand',
    period,
    lines,
    fullPrice,
    total,
    savings: fullPrice - total,
  };
}

function toPercent(discount: number): number {
  return Math.round(discount * 100);
}

export type EspaceId = 'pedagogie' | 'finances' | 'pilotage';

/** Ordre canonique des espaces (ordre d'affichage et ordre des lignes d'un devis). */
export const ESPACES: readonly EspaceId[] = ['pedagogie', 'finances', 'pilotage'];

export type Period = 'trimestre' | 'annee';

export type TierId = 'decouverte' | 'essentiel' | 'etablissement' | 'grand' | 'sur_devis';

export interface Tier {
  id: TierId;
  /** Nombre maximal d'élèves du palier (borne incluse) ; `null` = sans limite. */
  maxStudents: number | null;
  /** Prix par trimestre et par espace, en FCFA ; `null` = sur devis. */
  prices: Record<EspaceId, number> | null;
  free: boolean;
}

export interface PricingConfig {
  currency: 'XAF';
  /** Paliers par `maxStudents` croissant, le dernier (sans limite) étant le palier sur devis. */
  tiers: Tier[];
  /** Remise du pack des 3 espaces, décimale à 2 chiffres max (0.20 = 20 %). */
  packDiscount: number;
  /** Remise du paiement annuel, décimale à 2 chiffres max (0.15 = 15 %). */
  annualDiscount: number;
  trimestresParAn: number;
  /** Les totaux sont arrondis au multiple de `roundTo` le plus proche (FCFA). */
  roundTo: number;
}

// Valeurs d'exemple à remplacer par le propriétaire
export const defaultPricing: PricingConfig = {
  currency: 'XAF',
  tiers: [
    { id: 'decouverte', maxStudents: 50, prices: { pedagogie: 0, finances: 0, pilotage: 0 }, free: true },
    {
      id: 'essentiel',
      maxStudents: 300,
      prices: { pedagogie: 25000, finances: 20000, pilotage: 10000 },
      free: false,
    },
    {
      id: 'etablissement',
      maxStudents: 800,
      prices: { pedagogie: 50000, finances: 40000, pilotage: 20000 },
      free: false,
    },
    {
      id: 'grand',
      maxStudents: 2000,
      prices: { pedagogie: 90000, finances: 70000, pilotage: 35000 },
      free: false,
    },
    { id: 'sur_devis', maxStudents: null, prices: null, free: false },
  ],
  packDiscount: 0.2,
  annualDiscount: 0.15,
  trimestresParAn: 3,
  roundTo: 100,
};

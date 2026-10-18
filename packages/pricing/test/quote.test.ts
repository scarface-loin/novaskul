import { describe, expect, it } from 'vitest';
import { computeQuote, startingPrice, tierForStudents } from '../src/index';
import type { EspaceId } from '../src/index';

describe('tierForStudents', () => {
  it.each([
    [1, 'decouverte'],
    [50, 'decouverte'],
    [51, 'essentiel'],
    [300, 'essentiel'],
    [301, 'etablissement'],
    [800, 'etablissement'],
    [801, 'grand'],
    [2000, 'grand'],
    [2001, 'sur_devis'],
  ])('%i élèves → %s', (n, id) => expect(tierForStudents(n).id).toBe(id));

  it.each([0, -5, 12.5, NaN])('rejette %s élèves', (n) =>
    expect(() => tierForStudents(n)).toThrow(RangeError),
  );
});

describe('computeQuote', () => {
  it('découverte : gratuit', () => {
    expect(computeQuote({ students: 30, espaces: ['pedagogie'], period: 'annee' })).toEqual({
      kind: 'free',
      tierId: 'decouverte',
    });
  });

  it('au-delà de 2000 élèves : sur devis', () => {
    expect(computeQuote({ students: 2500, espaces: ['pedagogie'], period: 'trimestre' })).toEqual({
      kind: 'devis',
      tierId: 'sur_devis',
    });
  });

  it('un espace, trimestriel : aucune remise', () => {
    expect(computeQuote({ students: 120, espaces: ['pedagogie'], period: 'trimestre' })).toMatchObject({
      kind: 'priced',
      tierId: 'essentiel',
      fullPrice: 25000,
      total: 25000,
      savings: 0,
      lines: [{ espace: 'pedagogie', perTrimestre: 25000 }],
    });
  });

  it('deux espaces, annuel : remise annuelle seule, arrondie à 100', () => {
    expect(
      computeQuote({ students: 120, espaces: ['pedagogie', 'finances'], period: 'annee' }),
    ).toMatchObject({ fullPrice: 135000, total: 114800, savings: 20200 }); // 114 750 arrondi à 114 800
  });

  it('trois espaces, trimestriel : remise pack seule', () => {
    expect(
      computeQuote({ students: 120, espaces: ['pedagogie', 'finances', 'pilotage'], period: 'trimestre' }),
    ).toMatchObject({ fullPrice: 55000, total: 44000, savings: 11000 });
  });

  it('trois espaces, annuel : les deux remises se cumulent (exemple de référence)', () => {
    expect(
      computeQuote({ students: 120, espaces: ['pedagogie', 'finances', 'pilotage'], period: 'annee' }),
    ).toMatchObject({ fullPrice: 165000, total: 112200, savings: 52800 });
  });

  it('palier établissement, espaces dans le désordre', () => {
    expect(
      computeQuote({ students: 500, espaces: ['pilotage', 'finances', 'pedagogie'], period: 'annee' }),
    ).toMatchObject({ tierId: 'etablissement', fullPrice: 330000, total: 224400, savings: 105600 });
  });

  it('range les lignes dans l’ordre canonique des espaces', () => {
    const q = computeQuote({ students: 120, espaces: ['pilotage', 'pedagogie'], period: 'trimestre' });
    expect(q.kind === 'priced' && q.lines.map((l) => l.espace)).toEqual(['pedagogie', 'pilotage']);
  });

  it.each([[[]], [['pedagogie', 'pedagogie']], [['compta']]])('rejette espaces %j', (espaces) =>
    expect(() =>
      computeQuote({ students: 120, espaces: espaces as EspaceId[], period: 'trimestre' }),
    ).toThrow(RangeError),
  );

  it('rejette un nombre d’élèves invalide', () => {
    expect(() => computeQuote({ students: 0, espaces: ['pedagogie'], period: 'trimestre' })).toThrow(RangeError);
  });

  it('tous les montants sont des entiers', () => {
    const q = computeQuote({ students: 999, espaces: ['finances'], period: 'annee' });
    expect(q.kind).toBe('priced');
    if (q.kind === 'priced') {
      [q.fullPrice, q.total, q.savings].forEach((v) => expect(Number.isInteger(v)).toBe(true));
    }
  });
});

describe('startingPrice', () => {
  it('palier payant : plus petit prix par trimestre', () => {
    expect(startingPrice(tierForStudents(120))).toBe(10000);
  });

  it('palier gratuit : 0', () => {
    expect(startingPrice(tierForStudents(10))).toBe(0);
  });

  it('sur devis : null', () => {
    expect(startingPrice(tierForStudents(5000))).toBeNull();
  });
});

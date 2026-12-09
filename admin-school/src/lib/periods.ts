import type { AcademicPeriod, BulletinTemplateConfig, PeriodSequence } from "./types";

/** Libellé d'une clé de séquence : « seq3 » → « Séquence 3 ». */
export function sequenceLabel(key: string): string {
  const m = /^seq(\d+)$/.exec(key);
  return m ? `Séquence ${m[1]}` : key;
}

/** Séquences d'une période ; à défaut, la liste globale de l'établissement (même règle que le serveur). */
export function sequencesOf(
  period: AcademicPeriod | undefined,
  config: Pick<BulletinTemplateConfig, "sequencesParPeriode"> | undefined
): PeriodSequence[] {
  if (period?.sequences?.length) return period.sequences;
  return (config?.sequencesParPeriode ?? []).map((key) => ({ key, label: sequenceLabel(key) }));
}

/** Valeur du sélecteur « Type de bulletin » : `sequence:<clé>` ou `trimestre`. */
export type BulletinTypeValue = `sequence:${string}` | "trimestre";

export function bulletinTypeOptions(
  period: AcademicPeriod,
  periods: AcademicPeriod[],
  config?: Pick<BulletinTemplateConfig, "sequencesParPeriode">
): { value: BulletinTypeValue; label: string }[] {
  const sorted = [...periods].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const isLast = sorted.length === 3 && sorted[2].id === period.id;
  return [
    ...sequencesOf(period, config).map((s) => ({ value: `sequence:${s.key}` as const, label: s.label })),
    { value: "trimestre", label: isLast ? "Trimestre et bilan annuel" : "Trimestre" },
  ];
}

/** `sequence:seq1` → { scope: 'sequence', sequenceKey: 'seq1' } ; `trimestre` → { scope: 'trimestre' }. */
export function parseBulletinType(value: BulletinTypeValue): { scope: "sequence" | "trimestre"; sequenceKey?: string } {
  return value.startsWith("sequence:")
    ? { scope: "sequence", sequenceKey: value.slice("sequence:".length) }
    : { scope: "trimestre" };
}

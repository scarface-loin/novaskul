import { normalizeName } from "../../lib/curriculum";

/** Même limite que le serveur (lib/classBatch.js) : 1 écriture par classe et par matière. */
export const MAX_WRITES = 450;

/** Noms (normalisés) en double dans le lot ou déjà pris par une classe existante. */
export function conflictingNames(names: string[], existing: string[]): Set<string> {
  const taken = new Set(existing.map(normalizeName));
  const seen = new Set<string>();
  const conflicts = new Set<string>();
  for (const name of names) {
    const key = normalizeName(name);
    if (!key) continue;
    if (taken.has(key) || seen.has(key)) conflicts.add(key);
    seen.add(key);
  }
  return conflicts;
}

export function countWrites(levels: { classes: number; subjects: number }[]): number {
  return levels.reduce((sum, l) => sum + l.classes * (1 + l.subjects), 0);
}

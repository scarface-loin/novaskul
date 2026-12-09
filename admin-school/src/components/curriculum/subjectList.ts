import { normalizeName, type ProposedSubject } from "../../lib/curriculum";
import type { SubjectInput } from "../../lib/callables";

/** Bornes identiques au serveur (lib/classBatch.js). */
export const COEF_MIN = 0.5;
export const COEF_MAX = 20;

/** Ligne éditable : le coefficient reste du texte tant qu'on le saisit. */
export interface EditableSubject {
  key: string;
  checked: boolean;
  /** Déjà présente dans la classe : affichée grisée, jamais renvoyée. */
  existing?: boolean;
  name: string;
  coefficient: string;
  category: string;
}

let counter = 0;
export const newKey = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`;

export function toEditable(list: (ProposedSubject & { existing?: boolean })[]): EditableSubject[] {
  return list.map((s) => ({
    key: newKey(),
    checked: !s.existing,
    existing: s.existing,
    name: s.name,
    coefficient: String(s.coefficient),
    category: s.category,
  }));
}

export function parseCoefficient(value: string): number {
  return value.trim() === "" ? NaN : Number(value.replace(",", "."));
}

const isActive = (s: EditableSubject) => s.checked && !s.existing;

/** Erreurs par ligne cochée (clé → message) ; vide si tout est valide. */
export function subjectErrors(items: EditableSubject[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const seen = new Set<string>();
  for (const s of items) {
    if (s.existing) seen.add(normalizeName(s.name));
  }
  for (const s of items.filter(isActive)) {
    const coef = parseCoefficient(s.coefficient);
    const key = normalizeName(s.name);
    if (!key) errors[s.key] = "Nom requis.";
    else if (!Number.isFinite(coef) || coef < COEF_MIN || coef > COEF_MAX) {
      errors[s.key] = `Coefficient de ${COEF_MIN} à ${COEF_MAX}.`;
    } else if (seen.has(key)) errors[s.key] = "Matière en double.";
    seen.add(key);
  }
  return errors;
}

/** Matières cochées, prêtes à envoyer au serveur. */
export function checkedSubjects(items: EditableSubject[]): SubjectInput[] {
  return items.filter(isActive).map((s) => ({
    name: s.name.replace(/\s+/g, " ").trim(),
    coefficient: parseCoefficient(s.coefficient),
    category: s.category.trim() || "autres",
  }));
}

import { LEVELS } from "./levels";
import { SUBJECT_LISTS } from "./subjects";
import type { Enseignement, Level, LevelGroup, ProposedSubject, SchoolProfile, SchoolType, Section } from "./types";

export * from "./types";
export { LEVELS } from "./levels";

const SECTION_ORDER: Section[] = ["francophone", "anglophone"];
const ENSEIGNEMENT_ORDER: Enseignement[] = ["general", "technique"];

export const SECTION_LABELS: Record<Section, string> = { francophone: "Francophone", anglophone: "Anglophone" };
export const ENSEIGNEMENT_LABELS: Record<Enseignement, string> = { general: "Général", technique: "Technique" };

/** Même normalisation que le serveur (lib/classBatch.js) : sans casse, accents ni espaces superflues. */
export function normalizeName(value: string): string {
  return value.replace(/\s+/g, " ").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Vrai quand une école primaire ou secondaire n'a pas encore renseigné son profil. */
export function needsProfile(school: { type: SchoolType } & SchoolProfile): boolean {
  if (school.type === "superieur") return false;
  if (!school.sections?.length) return true;
  return school.type === "secondaire" && !school.enseignements?.length;
}

const isPrimaryCycle = (l: Level) => l.cycle === "maternelle" || l.cycle === "primaire";

/** Niveaux proposés à l'école, groupés par section puis enseignement (vide pour le supérieur). */
export function levelsForSchool(type: SchoolType, profile: SchoolProfile): LevelGroup[] {
  if (type === "superieur" || !profile.sections?.length) return [];
  const enseignements: Enseignement[] = type === "primaire" ? ["general"] : profile.enseignements ?? [];
  const groups: LevelGroup[] = [];
  for (const section of SECTION_ORDER.filter((s) => profile.sections!.includes(s))) {
    for (const enseignement of ENSEIGNEMENT_ORDER.filter((e) => enseignements.includes(e))) {
      const levels = LEVELS.filter(
        (l) =>
          l.section === section &&
          l.enseignement === enseignement &&
          isPrimaryCycle(l) === (type === "primaire")
      ).sort((a, b) => a.order - b.order);
      if (levels.length === 0) continue;
      const label =
        type === "primaire"
          ? `Section ${SECTION_LABELS[section].toLowerCase()}`
          : `Section ${SECTION_LABELS[section].toLowerCase()} · Enseignement ${ENSEIGNEMENT_LABELS[enseignement].toLowerCase()}`;
      groups.push({ section, enseignement, label, levels });
    }
  }
  return groups;
}

export function getLevel(id: string | undefined | null): Level | undefined {
  return id ? LEVELS.find((l) => l.id === id) : undefined;
}

/** Copie modifiable de la liste de matières du niveau (vide si inconnu). */
export function defaultSubjects(levelId: string): ProposedSubject[] {
  const level = getLevel(levelId);
  return (level ? SUBJECT_LISTS[level.subjectsKey] ?? [] : []).map((s) => ({ ...s }));
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Noms des divisions : « 6e A », « 6e B » ; « 2nde C1 » ; un seul : « 6e ». */
export function divisionNames(level: Level, count: number): string[] {
  if (count <= 0) return [];
  if (count === 1) return [level.label];
  return Array.from({ length: count }, (_, i) => {
    if (level.divisionStyle === "letter") return `${level.label} ${LETTERS[i] ?? i + 1}`;
    // Série d'une lettre (« 2nde C ») : chiffre accolé ; libellé long : chiffre séparé.
    return /\s[A-Z]$/.test(level.label) ? `${level.label}${i + 1}` : `${level.label} ${i + 1}`;
  });
}

/** Marque les matières proposées déjà présentes dans la classe. */
export function markExisting(
  existingNames: string[],
  proposed: ProposedSubject[]
): (ProposedSubject & { existing: boolean })[] {
  const existing = new Set(existingNames.map(normalizeName));
  return proposed.map((s) => ({ ...s, existing: existing.has(normalizeName(s.name)) }));
}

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

/*
 * Noms usuels d'une même matière : une classe qui a « SVT » ou « Histoire-Géographie » ne doit
 * pas se voir proposer « SVTEEHB », « Histoire » et « Géographie » comme matières nouvelles.
 * Une entrée peut couvrir plusieurs matières (Histoire-Géographie → histoire et géographie).
 */
const SUBJECT_ALIASES: Record<string, string[]> = {
  svt: ["svt", "svteehb", "sciences de la vie et de la terre", "biologie"],
  histoire: ["histoire", "histoire geographie", "hist geo", "history", "history and geography"],
  geographie: ["geographie", "histoire geographie", "hist geo", "geography", "history and geography"],
  eps: ["eps", "education physique et sportive", "education physique", "sport", "physical education", "pe"],
  ecm: [
    "ecm",
    "education a la citoyennete et morale",
    "education a la citoyennete",
    "citizenship education",
    "citizenship and moral education",
  ],
  maths: ["maths", "math", "mathematiques", "mathematics"],
  pct: ["pct", "physique chimie technologie", "physique chimie et technologie"],
  informatique: ["informatique", "tic", "ict", "computer science"],
  lcn: ["lcn", "langues et cultures nationales", "national languages and cultures"],
};

/** Clé de comparaison d'une matière : sans casse, accents, points ni tirets. */
function subjectKey(name: string): string {
  return normalizeName(name.replace(/\./g, "").replace(/[-'’/]/g, " "));
}

/** Matières « couvertes » par un nom : ses équivalents usuels, ou le nom lui-même. */
function subjectConcepts(name: string): string[] {
  const key = subjectKey(name);
  const concepts = Object.entries(SUBJECT_ALIASES)
    .filter(([, names]) => names.includes(key))
    .map(([concept]) => `#${concept}`);
  return concepts.length > 0 ? concepts : [key];
}

/** Marque les matières proposées déjà présentes dans la classe (noms usuels équivalents compris). */
export function markExisting(
  existingNames: string[],
  proposed: ProposedSubject[]
): (ProposedSubject & { existing: boolean })[] {
  const covered = new Set(existingNames.flatMap(subjectConcepts));
  return proposed.map((s) => ({ ...s, existing: subjectConcepts(s.name).every((c) => covered.has(c)) }));
}

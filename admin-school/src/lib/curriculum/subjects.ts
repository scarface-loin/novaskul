import type { ProposedSubject } from "./types";

/*
 * Listes de matières par défaut. Les coefficients sont des valeurs de départ réalistes, tirées de
 * l'usage MINEDUB / MINESEC : chaque école les ajuste avant d'enregistrer. Les catégories servent
 * au regroupement par domaine sur les bulletins.
 */

type Row = [name: string, coefficient: number];

function group(category: string, rows: Row[]): ProposedSubject[] {
  return rows.map(([name, coefficient]) => ({ name, coefficient, category }));
}

// ---------------------------------------------------------------- Primaire francophone (domaines)
const FR_LANGUES = "Langues et littérature";
const FR_SCIENCES = "Sciences et technologie";
const FR_HUMAINES = "Sciences humaines et sociales";
const FR_ARTS = "Arts et culture";
const FR_PERSO = "Développement personnel";

const frMaternelle: ProposedSubject[] = [
  ...group(FR_LANGUES, [["Langage", 1], ["Pré-lecture", 1], ["Graphisme", 1]]),
  ...group(FR_SCIENCES, [["Pré-mathématiques", 1], ["Activités d'éveil", 1]]),
  ...group(FR_ARTS, [["Activités artistiques (dessin, chant, comptines)", 1]]),
  ...group(FR_PERSO, [["Éducation physique", 1], ["Vie pratique et sociale", 1]]),
];

function frPrimaire(niveau: 1 | 2 | 3): ProposedSubject[] {
  return [
    ...group(FR_LANGUES, [["Français", 2], ["Anglais", niveau === 1 ? 1 : 2], ["Langues et cultures nationales", 1]]),
    ...group(FR_SCIENCES, [["Mathématiques", 2], ["Sciences et technologies", 1], ["Informatique", 1]]),
    ...group(FR_HUMAINES, [["Histoire", 1], ["Géographie", 1], ["Éducation à la citoyenneté et morale", 1]]),
    ...group(FR_ARTS, [["Éducation artistique", 1]]),
    ...group(FR_PERSO, [["Éducation physique et sportive", 1], ["Développement personnel (travaux pratiques)", 1]]),
  ];
}

// --------------------------------------------------------------- Primaire anglophone (domains)
const EN_LANG = "Languages";
const EN_SCI = "Science and Technology";
const EN_SOC = "Social Sciences";
const EN_ARTS = "Arts";
const EN_PERSO = "Personal Development";

const enNursery: ProposedSubject[] = [
  ...group(EN_LANG, [["Language and Communication", 1], ["Pre-reading", 1], ["Pre-writing", 1]]),
  ...group(EN_SCI, [["Number Work", 1], ["Environmental Awareness", 1]]),
  ...group(EN_ARTS, [["Drawing, Rhymes and Songs", 1]]),
  ...group(EN_PERSO, [["Physical Activities", 1], ["Practical Life", 1]]),
];

function enPrimary(level: 1 | 2 | 3): ProposedSubject[] {
  return [
    ...group(EN_LANG, [["English Language", 2], ["French", level === 1 ? 1 : 2], ["National Languages and Cultures", 1]]),
    ...group(EN_SCI, [["Mathematics", 2], ["Science and Technology", 1], ["ICT", 1]]),
    ...group(EN_SOC, [["Social Studies", 1], ["Citizenship and Moral Education", 1]]),
    ...group(EN_ARTS, [["Arts and Crafts", 1]]),
    ...group(EN_PERSO, [["Physical Education", 1], ["Personal Development", 1]]),
  ];
}

// --------------------------------------------------------- Secondaire général francophone
const LETTRES = "Lettres";
const SCIENCES = "Sciences";
const SH = "Sciences humaines";
const AUTRES = "Autres";

const humaines = (h: number, g: number): ProposedSubject[] =>
  group(SH, [["Histoire", h], ["Géographie", g], ["Éducation à la citoyenneté et morale", 1]]);
const eps: ProposedSubject[] = group(AUTRES, [["Éducation physique et sportive", 2]]);

const fr6e5e: ProposedSubject[] = [
  ...group(LETTRES, [["Français", 4], ["Anglais", 3], ["Langues et cultures nationales", 1]]),
  ...group(SCIENCES, [["Mathématiques", 4], ["SVTEEHB", 2], ["Physique-Chimie-Technologie", 2], ["Informatique", 1]]),
  ...humaines(2, 2),
  ...eps,
  ...group(AUTRES, [["Travail manuel", 1]]),
];

const fr4e3e: ProposedSubject[] = [
  ...group(LETTRES, [["Français", 4], ["Anglais", 3], ["Espagnol / Allemand (LV2)", 2], ["Langues et cultures nationales", 1]]),
  ...group(SCIENCES, [["Mathématiques", 4], ["SVTEEHB", 2], ["Physique-Chimie", 2], ["Informatique", 1]]),
  ...humaines(2, 2),
  ...eps,
];

const fr2ndeA: ProposedSubject[] = [
  ...group(LETTRES, [["Français", 4], ["Anglais", 3], ["Espagnol / Allemand (LV2)", 3]]),
  ...group(SCIENCES, [["Mathématiques", 2], ["SVTEEHB", 2], ["Physique-Chimie", 2], ["Informatique", 1]]),
  ...humaines(2, 2),
  ...eps,
];

const fr2ndeC: ProposedSubject[] = [
  ...group(LETTRES, [["Français", 3], ["Anglais", 2], ["Espagnol / Allemand (LV2)", 2]]),
  ...group(SCIENCES, [["Mathématiques", 6], ["Physique", 4], ["Chimie", 3], ["SVTEEHB", 2], ["Informatique", 2]]),
  ...humaines(2, 2),
  ...eps,
];

const fr1ereA: ProposedSubject[] = [
  ...group(LETTRES, [["Français", 5], ["Anglais", 4], ["Espagnol / Allemand (LV2)", 4]]),
  ...group(SCIENCES, [["Mathématiques", 2], ["SVTEEHB", 2], ["Informatique", 1]]),
  ...humaines(3, 3),
  ...eps,
];

function fr1ereScience(maths: number, svt: number): ProposedSubject[] {
  return [
    ...group(LETTRES, [["Français", 3], ["Anglais", 2]]),
    ...group(SCIENCES, [["Mathématiques", maths], ["Physique", 4], ["Chimie", 3], ["SVTEEHB", svt], ["Informatique", 2]]),
    ...humaines(2, 2),
    ...eps,
  ];
}

const frTleA: ProposedSubject[] = [
  ...group(LETTRES, [["Philosophie", 5], ["Français", 4], ["Anglais", 3], ["Espagnol / Allemand (LV2)", 3]]),
  ...group(SCIENCES, [["Mathématiques", 2], ["Informatique", 1]]),
  ...humaines(3, 3),
  ...eps,
];

function frTleScience(maths: number, physique: number, svt: number): ProposedSubject[] {
  return [
    ...group(LETTRES, [["Philosophie", 3], ["Français", 2], ["Anglais", 2]]),
    ...group(SCIENCES, [["Mathématiques", maths], ["Physique", physique], ["Chimie", 3], ["SVTEEHB", svt], ["Informatique", 2]]),
    ...humaines(2, 2),
    ...eps,
  ];
}

// ------------------------------------------------------- Secondaire technique francophone
const PRO_FR: ProposedSubject = { name: "Matières professionnelles (à préciser)", coefficient: 6, category: "Enseignement professionnel" };

function frTechnique(philo: boolean): ProposedSubject[] {
  return [
    ...group(LETTRES, [...(philo ? ([["Philosophie", 2]] as Row[]) : []), ["Français", 2], ["Anglais", 2]]),
    ...group(SCIENCES, [["Mathématiques", 3], ["Sciences physiques", 2], ["Informatique", 2]]),
    ...group(SH, [["Histoire-Géographie", 2], ["Éducation à la citoyenneté et morale", 1]]),
    ...eps,
    PRO_FR,
  ];
}

// --------------------------------------------------------- Secondaire général anglophone
const LANG = "Languages";
const SCI = "Sciences";
const HUM = "Humanities";
const OTHERS = "Others";

const enPE: ProposedSubject[] = group(OTHERS, [["Physical Education", 1]]);

const enF1F2: ProposedSubject[] = [
  ...group(LANG, [["English Language", 3], ["French", 3], ["National Languages and Cultures", 1]]),
  ...group(SCI, [["Mathematics", 3], ["Integrated Science", 2], ["Computer Science", 1]]),
  ...group(HUM, [["History", 2], ["Geography", 2], ["Citizenship Education", 1]]),
  ...enPE,
  ...group(OTHERS, [["Manual Labour", 1]]),
];

const enF3: ProposedSubject[] = [
  ...group(LANG, [["English Language", 3], ["French", 3], ["Literature in English", 2]]),
  ...group(SCI, [["Mathematics", 3], ["Biology", 2], ["Chemistry", 2], ["Physics", 2], ["Computer Science", 1]]),
  ...group(HUM, [["History", 2], ["Geography", 2], ["Citizenship Education", 1]]),
  ...enPE,
];

const enF4F5: ProposedSubject[] = [
  ...group(LANG, [["English Language", 3], ["French", 3], ["Literature in English", 2]]),
  ...group(SCI, [["Mathematics", 3], ["Biology", 2], ["Chemistry", 2], ["Physics", 2], ["Computer Science", 2]]),
  ...group(HUM, [["History", 2], ["Geography", 2], ["Economics", 2], ["Citizenship Education", 1]]),
  ...enPE,
];

const enSixthArts: ProposedSubject[] = [
  ...group(LANG, [["Use of English", 2], ["Literature in English", 4], ["French", 4]]),
  ...group(HUM, [["History", 4], ["Geography", 4], ["Economics", 3], ["Philosophy", 3]]),
  ...group(SCI, [["ICT", 2]]),
  ...enPE,
];

const enSixthScience: ProposedSubject[] = [
  ...group(LANG, [["Use of English", 2]]),
  ...group(SCI, [["Mathematics", 5], ["Further Mathematics", 3], ["Physics", 5], ["Chemistry", 5], ["Biology", 5], ["Computer Science", 3]]),
  ...enPE,
];

const enSixthCommercial: ProposedSubject[] = [
  ...group(LANG, [["Use of English", 2]]),
  ...group(HUM, [["Economics", 5], ["Accounting", 5], ["Business Management", 4], ["Geography", 3]]),
  ...group(SCI, [["Mathematics", 3], ["ICT", 2]]),
  ...enPE,
];

// ------------------------------------------------------- Secondaire technique anglophone
const PRO_EN: ProposedSubject = { name: "Professional subjects (to be specified)", coefficient: 6, category: "Professional Education" };

function enTechnical(sixth: boolean): ProposedSubject[] {
  return [
    ...group(LANG, [[sixth ? "Use of English" : "English Language", 2], ["French", 2]]),
    ...group(SCI, [["Mathematics", 3], ["Physics", 2], ["ICT", 2]]),
    ...group(HUM, sixth ? [["Citizenship Education", 1]] : [["History and Geography", 2], ["Citizenship Education", 1]]),
    ...enPE,
    PRO_EN,
  ];
}

/** Listes par clé (`Level.subjectsKey`). */
export const SUBJECT_LISTS: Record<string, ProposedSubject[]> = {
  "fr-mat": frMaternelle,
  "fr-prim-n1": frPrimaire(1),
  "fr-prim-n2": frPrimaire(2),
  "fr-prim-n3": frPrimaire(3),
  "en-nur": enNursery,
  "en-prim-l1": enPrimary(1),
  "en-prim-l2": enPrimary(2),
  "en-prim-l3": enPrimary(3),
  "fr-6e5e": fr6e5e,
  "fr-4e3e": fr4e3e,
  "fr-2ndeA": fr2ndeA,
  "fr-2ndeC": fr2ndeC,
  "fr-1ereA": fr1ereA,
  "fr-1ereC": fr1ereScience(6, 2),
  "fr-1ereD": fr1ereScience(4, 5),
  "fr-tleA": frTleA,
  "fr-tleC": frTleScience(7, 5, 2),
  "fr-tleD": frTleScience(4, 3, 6),
  "fr-tech-1c": frTechnique(false),
  "fr-tech-2c": frTechnique(false),
  "fr-tech-tle": frTechnique(true),
  "en-f1f2": enF1F2,
  "en-f3": enF3,
  "en-f4f5": enF4F5,
  "en-6arts": enSixthArts,
  "en-6sci": enSixthScience,
  "en-6com": enSixthCommercial,
  "en-tech-1c": enTechnical(false),
  "en-tech-2c": enTechnical(true),
};

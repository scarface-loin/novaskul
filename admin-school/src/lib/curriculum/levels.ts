import type { Cycle, Enseignement, Level, Section } from "./types";

/** Fabrique une série de niveaux d'un même groupe (ordre = position). */
function series(
  prefix: string,
  section: Section,
  enseignement: Enseignement,
  start: number,
  rows: [id: string, label: string, cycle: Cycle, subjectsKey: string, divisionStyle?: Level["divisionStyle"]][]
): Level[] {
  return rows.map(([id, label, cycle, subjectsKey, divisionStyle = "letter"], i) => ({
    id: `${prefix}-${id}`,
    label,
    section,
    enseignement,
    cycle,
    order: start + i,
    divisionStyle,
    subjectsKey,
  }));
}

/**
 * Niveaux proposés. Les niveaux francophones et anglophones ne se recouvrent pas : le niveau
 * choisi suffit à connaître la section d'une classe dans une école bilingue.
 */
export const LEVELS: Level[] = [
  // ---- Primaire francophone (MINEDUB) : maternelle + 3 niveaux du primaire ----
  ...series("fr-prim", "francophone", "general", 0, [
    ["ps", "Petite section", "maternelle", "fr-mat"],
    ["ms", "Moyenne section", "maternelle", "fr-mat"],
    ["gs", "Grande section", "maternelle", "fr-mat"],
    ["sil", "SIL", "primaire", "fr-prim-n1"],
    ["cp", "CP", "primaire", "fr-prim-n1"],
    ["ce1", "CE1", "primaire", "fr-prim-n2"],
    ["ce2", "CE2", "primaire", "fr-prim-n2"],
    ["cm1", "CM1", "primaire", "fr-prim-n3"],
    ["cm2", "CM2", "primaire", "fr-prim-n3"],
  ]),
  // ---- Primaire anglophone ----
  ...series("en-prim", "anglophone", "general", 0, [
    ["n1", "Nursery 1", "maternelle", "en-nur"],
    ["n2", "Nursery 2", "maternelle", "en-nur"],
    ["c1", "Class 1", "primaire", "en-prim-l1"],
    ["c2", "Class 2", "primaire", "en-prim-l1"],
    ["c3", "Class 3", "primaire", "en-prim-l2"],
    ["c4", "Class 4", "primaire", "en-prim-l2"],
    ["c5", "Class 5", "primaire", "en-prim-l3"],
    ["c6", "Class 6", "primaire", "en-prim-l3"],
  ]),
  // ---- Secondaire général francophone (MINESEC) ----
  ...series("fr-sec-gen", "francophone", "general", 0, [
    ["6e", "6e", "premier_cycle", "fr-6e5e"],
    ["5e", "5e", "premier_cycle", "fr-6e5e"],
    ["4e", "4e", "premier_cycle", "fr-4e3e"],
    ["3e", "3e", "premier_cycle", "fr-4e3e"],
    ["2ndeA", "2nde A", "second_cycle", "fr-2ndeA", "number"],
    ["2ndeC", "2nde C", "second_cycle", "fr-2ndeC", "number"],
    ["1ereA", "1ère A", "second_cycle", "fr-1ereA", "number"],
    ["1ereC", "1ère C", "second_cycle", "fr-1ereC", "number"],
    ["1ereD", "1ère D", "second_cycle", "fr-1ereD", "number"],
    ["tleA", "Tle A", "second_cycle", "fr-tleA", "number"],
    ["tleC", "Tle C", "second_cycle", "fr-tleC", "number"],
    ["tleD", "Tle D", "second_cycle", "fr-tleD", "number"],
  ]),
  // ---- Secondaire technique francophone : tronc commun ----
  ...series("fr-sec-tech", "francophone", "technique", 0, [
    ["1a", "1ère année", "premier_cycle", "fr-tech-1c"],
    ["2a", "2e année", "premier_cycle", "fr-tech-1c"],
    ["3a", "3e année", "premier_cycle", "fr-tech-1c"],
    ["4a", "4e année", "premier_cycle", "fr-tech-1c"],
    ["2nde", "2nde technique", "second_cycle", "fr-tech-2c"],
    ["1ere", "1ère technique", "second_cycle", "fr-tech-2c"],
    ["tle", "Tle technique", "second_cycle", "fr-tech-tle"],
  ]),
  // ---- Secondaire général anglophone ----
  ...series("en-sec-gen", "anglophone", "general", 0, [
    ["f1", "Form 1", "premier_cycle", "en-f1f2"],
    ["f2", "Form 2", "premier_cycle", "en-f1f2"],
    ["f3", "Form 3", "premier_cycle", "en-f3"],
    ["f4", "Form 4", "premier_cycle", "en-f4f5"],
    ["f5", "Form 5", "premier_cycle", "en-f4f5"],
    ["l6arts", "Lower Sixth Arts", "second_cycle", "en-6arts", "number"],
    ["l6sci", "Lower Sixth Science", "second_cycle", "en-6sci", "number"],
    ["l6com", "Lower Sixth Commercial", "second_cycle", "en-6com", "number"],
    ["u6arts", "Upper Sixth Arts", "second_cycle", "en-6arts", "number"],
    ["u6sci", "Upper Sixth Science", "second_cycle", "en-6sci", "number"],
    ["u6com", "Upper Sixth Commercial", "second_cycle", "en-6com", "number"],
  ]),
  // ---- Secondaire technique anglophone : tronc commun ----
  ...series("en-sec-tech", "anglophone", "technique", 0, [
    ["f1", "Form 1 Technical", "premier_cycle", "en-tech-1c"],
    ["f2", "Form 2 Technical", "premier_cycle", "en-tech-1c"],
    ["f3", "Form 3 Technical", "premier_cycle", "en-tech-1c"],
    ["f4", "Form 4 Technical", "premier_cycle", "en-tech-1c"],
    ["f5", "Form 5 Technical", "premier_cycle", "en-tech-1c"],
    ["l6", "Lower Sixth Technical", "second_cycle", "en-tech-2c", "number"],
    ["u6", "Upper Sixth Technical", "second_cycle", "en-tech-2c", "number"],
  ]),
];

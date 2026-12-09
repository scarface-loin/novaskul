/** Catalogue des niveaux et matières proposés par défaut (système éducatif camerounais). */

export type Section = "francophone" | "anglophone";
export type Enseignement = "general" | "technique";
export type SchoolType = "primaire" | "secondaire" | "superieur";

/** Profil pédagogique de l'école (champs `sections` / `enseignements` de schools/{id}). */
export interface SchoolProfile {
  sections?: Section[];
  enseignements?: Enseignement[];
}

export type Cycle = "maternelle" | "primaire" | "premier_cycle" | "second_cycle";

export interface Level {
  /** Identifiant stable, enregistré sur la classe (`levelId`). */
  id: string;
  /** Libellé affiché et base du nom des classes (« 6e », « 2nde C », « Form 1 »). */
  label: string;
  section: Section;
  enseignement: Enseignement;
  cycle: Cycle;
  /** Ordre d'affichage dans son groupe. */
  order: number;
  /** Divisions : lettres (« 6e A ») ou chiffres pour les niveaux à série (« 2nde C1 »). */
  divisionStyle: "letter" | "number";
  /** Clé de la liste de matières (plusieurs niveaux peuvent partager la même). */
  subjectsKey: string;
}

export interface ProposedSubject {
  name: string;
  coefficient: number;
  /** Catégorie : sert au regroupement par domaine des bulletins. */
  category: string;
}

export interface LevelGroup {
  section: Section;
  enseignement: Enseignement;
  /** Titre du groupe, ex. « Section francophone · Enseignement général ». */
  label: string;
  levels: Level[];
}

import { matchPath } from "react-router-dom";
import {
  AlertTriangleIcon,
  BookIcon,
  BuildingIcon,
  CalculatorIcon,
  CameraIcon,
  ChartIcon,
  ClipboardCheckIcon,
  ClockIcon,
  FileTextIcon,
  GridIcon,
  PencilIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
  type NavItem,
  type NavTone,
} from "@nova-school/ui";
import type { SchoolRole } from "./auth";
import type { School } from "./types";

/**
 * Espaces de l'application école (vision Novaskul : interface « à la Canva »). Le socle
 * (« Établissement ») est toujours là ; Pédagogie, Finances et Pilotage sont les trois espaces
 * vendus à la carte. Chaque espace a sa couleur (la même que sur le site vitrine), sa navigation,
 * et l'on passe de l'un à l'autre par le sélecteur d'espaces ou par le lanceur `/espaces`.
 *
 * Les adresses des pages n'ont pas changé : c'est la table `ROUTES` qui rattache chaque adresse
 * à son espace. Le verrouillage par licence (sous-projet « Licences & modules ») viendra se
 * brancher sur `espacesForRole`.
 */
export type EspaceKey = "etablissement" | "pedagogie" | "finances" | "pilotage";

type SchoolType = School["type"] | null | undefined;

export interface EspaceDef {
  key: EspaceKey;
  label: string;
  /** Libellé court pour la barre d'onglets mobile (5 onglets sur 390 px). */
  shortLabel: string;
  tagline: string;
  tone: NavTone;
  Icon: (p: { className?: string }) => JSX.Element;
}

export const ESPACES: Record<EspaceKey, EspaceDef> = {
  etablissement: {
    key: "etablissement",
    label: "Établissement",
    shortLabel: "École",
    tagline: "Élèves, classes, enseignants et personnel.",
    tone: "neutral",
    Icon: BuildingIcon,
  },
  pedagogie: {
    key: "pedagogie",
    label: "Pédagogie",
    shortLabel: "Pédagogie",
    tagline: "Appel, notes, corrections et bulletins.",
    tone: "brand",
    Icon: BookIcon,
  },
  finances: {
    key: "finances",
    label: "Finances",
    shortLabel: "Finances",
    tagline: "Frais de scolarité, encaissements et comptabilité.",
    tone: "cyan",
    Icon: WalletIcon,
  },
  pilotage: {
    key: "pilotage",
    label: "Pilotage",
    shortLabel: "Pilotage",
    tagline: "Indicateurs de l'établissement en un coup d'œil.",
    tone: "amber",
    Icon: ChartIcon,
  },
};

/** Ordre d'affichage : le socle d'abord, puis les espaces dans l'ordre du site vitrine. */
export const ESPACE_ORDER: EspaceKey[] = ["etablissement", "pedagogie", "finances", "pilotage"];

interface RouteMeta {
  pattern: string;
  title: string;
  espace: EspaceKey | null;
}

// Du plus précis au plus général : `matchPath` s'arrête au premier motif qui correspond.
const ROUTES: RouteMeta[] = [
  { pattern: "/espaces", title: "Accueil", espace: null },
  { pattern: "/profil", title: "Profil", espace: null },
  { pattern: "/tableau-de-bord", title: "Tableau de bord", espace: "pilotage" },
  { pattern: "/eleves/nouveau", title: "Inscrire un élève", espace: "etablissement" },
  { pattern: "/eleves/importer", title: "Importer une liste", espace: "etablissement" },
  { pattern: "/eleves/:studentId", title: "Fiche élève", espace: "etablissement" },
  { pattern: "/eleves", title: "Élèves", espace: "etablissement" },
  { pattern: "/classes/nouvelles", title: "Créer plusieurs classes", espace: "etablissement" },
  { pattern: "/classes/:classId", title: "Classe", espace: "etablissement" },
  { pattern: "/classes", title: "Classes", espace: "etablissement" },
  { pattern: "/enseignants/nouveau", title: "Nouvel enseignant", espace: "etablissement" },
  { pattern: "/enseignants/:teacherId", title: "Enseignant", espace: "etablissement" },
  { pattern: "/enseignants", title: "Enseignants", espace: "etablissement" },
  { pattern: "/personnel/nouveau", title: "Nouveau personnel", espace: "etablissement" },
  { pattern: "/appel", title: "Appel", espace: "pedagogie" },
  { pattern: "/bulletins", title: "Bulletins", espace: "pedagogie" },
  { pattern: "/parametres-bulletin", title: "Paramètres des bulletins", espace: "pedagogie" },
  { pattern: "/corrections", title: "Corrections de notes", espace: "pedagogie" },
  { pattern: "/mes-classes", title: "Mes classes", espace: "pedagogie" },
  { pattern: "/scanner", title: "Scanner une fiche", espace: "pedagogie" },
  { pattern: "/notes", title: "Notes", espace: "pedagogie" },
  { pattern: "/absences", title: "Heures d'absence", espace: "pedagogie" },
  { pattern: "/paiements/:studentId", title: "Enregistrer un paiement", espace: "finances" },
  { pattern: "/paiements", title: "Paiements", espace: "finances" },
  { pattern: "/comptabilite", title: "Comptabilité", espace: "finances" },
];

export function routeMeta(pathname: string): RouteMeta | undefined {
  return ROUTES.find((r) => matchPath({ path: r.pattern, end: true }, pathname));
}

const isDirection = (role: SchoolRole | null) => role === "admin_ecole" || role === "censeur";

/** Espaces visibles pour ce rôle, dans l'ordre d'affichage. */
export function espacesForRole(role: SchoolRole | null): EspaceKey[] {
  switch (role) {
    case "admin_ecole":
      return [...ESPACE_ORDER];
    case "censeur":
      // Même périmètre que le proviseur, sauf la finance.
      return ["etablissement", "pedagogie", "pilotage"];
    case "surveillant_general":
      return ["etablissement", "pedagogie"];
    case "enseignant":
    case "secretaire":
      return ["pedagogie"];
    default:
      return [];
  }
}

/** Liens de la navigation d'un espace pour ce rôle (4 au plus : ils tiennent dans la barre mobile). */
export function navForEspace(espace: EspaceKey, role: SchoolRole | null, schoolType: SchoolType): NavItem[] {
  switch (espace) {
    case "etablissement": {
      if (role === "surveillant_general") {
        return [{ key: "eleves", label: "Élèves", href: "/eleves", icon: <UsersIcon /> }];
      }
      if (!isDirection(role)) return [];
      // « Inscrire un élève » n'est pas un lien de menu : le lien « Élèves » couvre déjà ses
      // sous-pages (deux liens actifs à la fois), et l'action est sur la liste et l'accueil.
      const items: NavItem[] = [
        { key: "eleves", label: "Élèves", href: "/eleves", icon: <UsersIcon /> },
        { key: "classes", label: "Classes", href: "/classes", icon: <GridIcon /> },
        { key: "enseignants", label: "Enseignants", href: "/enseignants", icon: <UsersIcon /> },
      ];
      // Le chef d'établissement nomme son personnel : censeur et surveillant général au
      // secondaire, secrétaire pédagogique partout (cf. createStaffAccount.js côté fonctions).
      if (role === "admin_ecole") {
        items.push({
          key: "personnel",
          label: "Personnel",
          href: "/personnel/nouveau",
          icon: <UsersIcon />,
        });
      }
      return items;
    }

    case "pedagogie": {
      if (role === "enseignant") {
        const items: NavItem[] = [
          { key: "mes-classes", label: "Mes classes", href: "/mes-classes", icon: <GridIcon /> },
          { key: "scanner", label: "Scanner", href: "/scanner", icon: <CameraIcon /> },
          { key: "notes", label: "Notes", href: "/notes", icon: <PencilIcon /> },
          { key: "corrections", label: "Corrections", href: "/corrections", icon: <AlertTriangleIcon /> },
        ];
        // Au primaire, pas de surveillant général : l'enseignant fait l'appel de sa classe.
        if (schoolType === "primaire") {
          items.splice(1, 0, { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> });
          items[items.length - 1] = { ...items[items.length - 1], overflow: true };
        }
        return items;
      }
      const absences: NavItem = { key: "absences", label: "Absences", href: "/absences", icon: <ClockIcon /> };
      if (role === "secretaire") {
        return [
          { key: "notes", label: "Notes", href: "/notes", icon: <PencilIcon /> },
          { key: "scanner", label: "Scanner", href: "/scanner", icon: <CameraIcon /> },
          absences,
          { key: "bulletins", label: "Bulletins", href: "/bulletins", icon: <FileTextIcon /> },
        ];
      }
      if (role === "surveillant_general") {
        return [
          { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> },
          absences,
          // Certains surveillants généraux enseignent aussi : ils saisissent les notes de leurs matières.
          { key: "notes", label: "Notes", href: "/notes", icon: <PencilIcon /> },
        ];
      }
      if (!isDirection(role)) return [];
      return [
        { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> },
        { key: "bulletins", label: "Bulletins", href: "/bulletins", icon: <FileTextIcon /> },
        { key: "corrections", label: "Corrections", href: "/corrections", icon: <AlertTriangleIcon /> },
        { key: "parametres-bulletin", label: "Paramètres", href: "/parametres-bulletin", icon: <SettingsIcon /> },
        { key: "notes", label: "Notes", href: "/notes", icon: <PencilIcon />, overflow: true },
        { ...absences, overflow: true },
      ];
    }

    case "finances":
      if (role !== "admin_ecole") return [];
      return [
        { key: "paiements", label: "Paiements", href: "/paiements", icon: <WalletIcon /> },
        { key: "comptabilite", label: "Comptabilité", href: "/comptabilite", icon: <CalculatorIcon /> },
      ];

    case "pilotage":
      if (!isDirection(role)) return [];
      return [{ key: "dashboard", label: "Tableau de bord", href: "/tableau-de-bord", icon: <ChartIcon /> }];
  }
}

/** Première page d'un espace (cible des cartes du lanceur et du sélecteur). */
export function espaceHome(espace: EspaceKey, role: SchoolRole | null, schoolType: SchoolType): string {
  return navForEspace(espace, role, schoolType)[0]?.href ?? "/espaces";
}

/** Page d'arrivée après connexion. */
export function homeForRole(role: SchoolRole | null): string {
  if (role === "enseignant") return "/mes-classes";
  if (role === "surveillant_general") return "/appel";
  if (role === "secretaire") return "/notes";
  return "/espaces";
}

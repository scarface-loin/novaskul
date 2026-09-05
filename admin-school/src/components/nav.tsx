import {
  AlertTriangleIcon,
  CalculatorIcon,
  CameraIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  GridIcon,
  HomeIcon,
  PencilIcon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
  type NavItem,
} from "@nova-school/ui";
import type { SchoolRole } from "../lib/auth";
import type { School } from "../lib/types";

/**
 * Nav adaptée au rôle courant (section 4 de FRONTEND-UX-RESPONSIVE-GUIDE.md) : 4 icônes
 * primaires en barre d'onglets mobile, le reste dans le menu "Plus" (`overflow: true`) — le
 * sidebar desktop affiche toujours la liste complète. `schoolType` affine l'affichage pour
 * l'enseignant : au primaire (pas de surveillant général, cf. NewStaff/Appel), c'est lui qui
 * fait l'appel de sa classe.
 */
export function getNavItems(role: SchoolRole | null, schoolType?: School["type"] | null): NavItem[] {
  if (role === "enseignant") {
    const items: NavItem[] = [
      { key: "mes-classes", label: "Mes classes", href: "/mes-classes", icon: <GridIcon /> },
      { key: "scanner", label: "Scanner une fiche", href: "/scanner", icon: <CameraIcon /> },
      { key: "notes", label: "Notes", href: "/notes", icon: <PencilIcon /> },
      {
        key: "corrections",
        label: "Corrections de notes",
        href: "/corrections",
        icon: <AlertTriangleIcon />,
        overflow: true,
      },
      { key: "profil", label: "Profil", href: "/profil", icon: <UserIcon /> },
    ];
    if (schoolType === "primaire") {
      items.splice(1, 0, { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> });
    }
    return items;
  }

  if (role === "surveillant_general") {
    return [
      { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> },
      { key: "eleves", label: "Élèves", href: "/eleves", icon: <UsersIcon /> },
      { key: "profil", label: "Profil", href: "/profil", icon: <UserIcon /> },
    ];
  }

  // admin_ecole (proviseur) et censeur - même nav, sauf "Comptabilité" réservé au proviseur.
  const items: NavItem[] = [
    { key: "dashboard", label: "Tableau de bord", href: "/tableau-de-bord", icon: <HomeIcon /> },
    { key: "eleves", label: "Élèves", href: "/eleves", icon: <UsersIcon /> },
    { key: "appel", label: "Appel", href: "/appel", icon: <ClipboardCheckIcon /> },
    { key: "bulletins", label: "Bulletins", href: "/bulletins", icon: <FileTextIcon /> },
    { key: "classes", label: "Classes", href: "/classes", icon: <GridIcon />, overflow: true },
    { key: "enseignants", label: "Enseignants", href: "/enseignants", icon: <UsersIcon />, overflow: true },
    {
      key: "parametres-bulletin",
      label: "Paramètres bulletin",
      href: "/parametres-bulletin",
      icon: <SettingsIcon />,
      overflow: true,
    },
    {
      key: "corrections",
      label: "Corrections de notes",
      href: "/corrections",
      icon: <AlertTriangleIcon />,
      overflow: true,
    },
    { key: "profil", label: "Profil", href: "/profil", icon: <UserIcon />, overflow: true },
  ];

  if (role === "admin_ecole") {
    items.splice(2, 0, { key: "paiements", label: "Paiements", href: "/paiements", icon: <WalletIcon /> });
    items.push({
      key: "comptabilite",
      label: "Comptabilité",
      href: "/comptabilite",
      icon: <CalculatorIcon />,
      overflow: true,
    });
    // Censeur et surveillant général sont des postes secondaire/lycée (MINESEC) - inexistants
    // au primaire (structure MINEDUB), cf. createStaffAccount.js côté fonctions.
    if (schoolType !== "primaire") {
      items.push({
        key: "personnel",
        label: "Nouveau personnel",
        href: "/personnel/nouveau",
        icon: <UsersIcon />,
        overflow: true,
      });
    }
  }

  return items;
}

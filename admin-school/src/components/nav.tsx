import {
  AlertTriangleIcon,
  CalculatorIcon,
  CameraIcon,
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

/**
 * Nav adaptée au rôle courant (section 4 de FRONTEND-UX-RESPONSIVE-GUIDE.md) : 4 icônes
 * primaires en barre d'onglets mobile, le reste dans le menu "Plus" (`overflow: true`) — le
 * sidebar desktop affiche toujours la liste complète.
 */
export function getNavItems(role: SchoolRole | null): NavItem[] {
  if (role === "enseignant") {
    return [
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
  }

  // admin_ecole
  return [
    { key: "dashboard", label: "Tableau de bord", href: "/tableau-de-bord", icon: <HomeIcon /> },
    { key: "eleves", label: "Élèves", href: "/eleves", icon: <UsersIcon /> },
    { key: "paiements", label: "Paiements", href: "/paiements", icon: <WalletIcon /> },
    { key: "bulletins", label: "Bulletins", href: "/bulletins", icon: <FileTextIcon /> },
    { key: "classes", label: "Classes", href: "/classes", icon: <GridIcon />, overflow: true },
    { key: "enseignants", label: "Enseignants", href: "/enseignants", icon: <UsersIcon />, overflow: true },
    { key: "comptabilite", label: "Comptabilité", href: "/comptabilite", icon: <CalculatorIcon />, overflow: true },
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
}

import { BuildingIcon, HomeIcon, UserIcon, type NavItem } from "@nova-school/ui";

export const navItems: NavItem[] = [
  { key: "dashboard", label: "Tableau de bord", href: "/tableau-de-bord", icon: <HomeIcon /> },
  { key: "schools", label: "Établissements", href: "/etablissements", icon: <BuildingIcon /> },
  { key: "profile", label: "Profil", href: "/profil", icon: <UserIcon /> },
];

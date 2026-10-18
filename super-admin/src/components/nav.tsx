import { BuildingIcon, HomeIcon, InboxIcon, UserIcon, type NavItem } from "@nova-school/ui";

export const navItems: NavItem[] = [
  { key: "dashboard", label: "Tableau de bord", href: "/tableau-de-bord", icon: <HomeIcon /> },
  { key: "schools", label: "Établissements", href: "/etablissements", icon: <BuildingIcon /> },
  { key: "prospects", label: "Prospects", href: "/prospects", icon: <InboxIcon /> },
  { key: "profile", label: "Profil", href: "/profil", icon: <UserIcon /> },
];

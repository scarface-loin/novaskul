/**
 * Dictionnaire de référence (FR). `en.ts` est typé `Dict = typeof fr` : une clé manquante ou en
 * trop dans l'anglais fait échouer `astro check`. Les tâches suivantes ajoutent leurs sections ici
 * et dans `en.ts`.
 */
export const fr = {
  meta: {
    siteName: "Novaskul",
    defaultTitle: "Novaskul — Logiciel de gestion scolaire au Cameroun",
    defaultDescription:
      "Bulletins, scolarité et pilotage de votre établissement dans une seule application, en français et en anglais. Gratuit jusqu’à 50 élèves.",
  },
  nav: {
    espaces: "Espaces",
    tarifs: "Tarifs",
    faq: "FAQ",
    login: "Se connecter",
    demo: "Demander une démo",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    mainNav: "Navigation principale",
    homeLabel: "Novaskul, retour à l’accueil",
    skipToContent: "Aller au contenu",
    switchLanguage: "English",
    switchLanguageLabel: "Passer le site en anglais",
  },
  footer: {
    tagline: "La gestion scolaire pensée pour les établissements du Cameroun.",
    product: "Produit",
    legal: "Informations légales",
    contact: "Contact",
    rights: "Tous droits réservés.",
    mentions: "Mentions légales",
    privacy: "Confidentialité",
    terms: "Conditions générales de vente",
    language: "Langue",
  },
  common: {
    ctaDemo: "Demander une démo",
    ctaPricing: "Voir les tarifs",
    ctaLogin: "Se connecter",
  },
  whatsapp: {
    label: "Écrire sur WhatsApp",
    defaultMessage: "Bonjour, je souhaite une démo de Novaskul pour mon établissement.",
  },
  home: {
    // Contenu provisoire : la page d’accueil complète est construite à la tâche 9.
    hero: {
      title: "La gestion de votre établissement, simple et connectée",
      subtitle:
        "Notes, bulletins, scolarité et pilotage : prenez seulement les espaces dont vous avez besoin. Gratuit jusqu’à 50 élèves.",
    },
  },
  notFound: {
    title: "Page introuvable",
    text: "La page que vous cherchez n’existe pas ou a été déplacée.",
    backHome: "Retour à l’accueil",
    otherLanguage: "Read this site in English",
  },
};

export type Dict = typeof fr;

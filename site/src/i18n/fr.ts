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
      "Notes, bulletins à en-tête officiel bilingue, scolarité et pilotage de votre établissement dans une seule application. Gratuit jusqu’à 50 élèves.",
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
  // Accueil (spec §5). Ne revendiquer que les fonctionnalités « disponibles » de la table de
  // vérité (plan, tâche 10). Typographie : espace insécable (\u00a0) avant « : » et « % », espace
  // fine insécable (\u202f) avant « ? », pour qu'aucun signe ne tombe seul en début de ligne.
  home: {
    hero: {
      badge: "Gratuit jusqu’à 50 élèves",
      // Le titre H1 complet est « Gérez toute votre école. Ou juste les bulletins. ».
      titleLead: "Gérez toute votre école.",
      titleAccent: "Ou juste les bulletins.",
      subtitle:
        "Activez seulement les espaces dont vous avez besoin\u00a0: Pédagogie, Finances, Pilotage. Tout reste connecté.",
      points: ["Primaire et secondaire", "Sur téléphone ou ordinateur", "Rien à installer"],
      mock: {
        label: "Illustration des espaces Novaskul",
        heading: "Vos espaces",
        school: { title: "Mon école", text: "Élèves, classes, enseignants" },
        pedagogie: { title: "Pédagogie", text: "Notes et bulletins" },
        finances: { title: "Finances", text: "Scolarité et caisse" },
        pilotage: { title: "Pilotage", text: "Effectifs et résultats" },
      },
    },
    trust: {
      label: "Pensé pour vous",
      items: ["MINESEC", "MINEDUB", "Bulletins à en-tête bilingue"],
      // Affichés seulement si `site.mobileMoneyLive` (config/site.ts).
      mobileMoney: [
        // À VALIDER : seulement quand le paiement Freemopay est en ligne
        "MTN MoMo",
        // À VALIDER : seulement quand le paiement Freemopay est en ligne
        "Orange Money",
      ],
    },
    beforeAfter: {
      eyebrow: "Avant / Avec Novaskul",
      title: "Moins de paperasse, plus de temps pour vos élèves",
      lead: "Les tâches qui prennent des soirées entières deviennent quelques gestes simples.",
      beforeLabel: "Avant",
      afterLabel: "Avec Novaskul",
      items: {
        bulletins: {
          topic: "Bulletins",
          // À VALIDER : durée (« des jours ») non mesurée
          before:
            "Des jours à calculer les moyennes et les rangs, puis à remplir chaque bulletin à la main.",
          // À VALIDER : durée (« en quelques minutes ») non mesurée
          after:
            "Moyennes et rangs sont calculés pour vous\u00a0: les bulletins PDF de toute la classe sont prêts en quelques minutes.",
        },
        caisse: {
          topic: "Caisse",
          before:
            "Des reçus sur carnet, un cahier de caisse à recompter et des soldes que personne ne connaît vraiment.",
          after:
            "Chaque versement donne un reçu, le relevé de chaque élève reste à jour et les impayés sont listés automatiquement.",
        },
        inscriptions: {
          topic: "Inscriptions",
          before:
            "Chaque acte de naissance recopié à la main, avec des fautes de frappe qui suivent l’élève pendant des années.",
          after:
            "Une photo de l’acte de naissance pré-remplit la fiche\u00a0; le matricule et le reçu d’inscription sont générés automatiquement.",
        },
        fiches: {
          topic: "Fiches de notes",
          before:
            "Des fiches papier qui passent de main en main, puis des centaines de notes ressaisies une à une.",
          // À VALIDER : durée (« en quelques secondes ») non mesurée
          after:
            "L’enseignant photographie la fiche remplie\u00a0: l’IA lit les notes, il vérifie et valide en quelques secondes.",
        },
      },
    },
    espaces: {
      eyebrow: "Les espaces",
      title: "Prenez seulement ce qu’il vous faut, tout reste connecté",
      lead: "Chaque espace s’active séparément et partage les mêmes élèves, classes et enseignants. Commencez par un seul, ajoutez les autres quand vous voulez.",
      socle: {
        badge: "Inclus partout",
        title: "Le socle",
        text: "La base commune à tous les espaces, toujours incluse.",
        features: [
          "Inscription par photo des pièces",
          "Matricule automatique",
          "Reçu d’inscription",
          "Classes et matières",
          "Comptes enseignants et affectations",
        ],
      },
      pedagogie: {
        name: "Pédagogie",
        tagline: "Des notes aux bulletins, sans rien recopier.",
        features: [
          "Saisie des notes et scanner IA des fiches",
          "Bulletins PDF primaire et secondaire",
          "QR de vérification sur chaque bulletin",
          "Corrections de notes validées par l’administration",
        ],
        link: "Découvrir Pédagogie",
      },
      finances: {
        name: "Finances",
        tagline: "La scolarité et la caisse, enfin claires.",
        features: [
          "Frais de scolarité par classe",
          "Encaissements avec reçu",
          "Relevé par élève et suivi des impayés",
          "Comptabilité, salaires et rapport financier",
        ],
        link: "Découvrir Finances",
      },
      pilotage: {
        name: "Pilotage",
        tagline: "Les chiffres clés de votre établissement, d’un coup d’œil.",
        features: [
          "Effectifs et quota en temps réel",
          "Résultats de classe\u00a0: moyennes et rangs",
          "Vue d’ensemble des impayés",
        ],
        link: "Découvrir Pilotage",
      },
    },
    features: {
      eyebrow: "Fonctionnalités phares",
      title: "Les outils qui changent le quotidien de l’école",
      lead: "Conçus pour les réalités des établissements camerounais\u00a0: fiches papier, actes de naissance, paiements en plusieurs tranches.",
      scanner: {
        title: "Scanner IA des fiches de notes",
        text: "L’enseignant photographie la fiche papier remplie. L’IA lit chaque note, l’associe au bon élève et signale ce qui reste à vérifier avant validation.",
        sheet: "Fiche de notes",
        recognized: "Notes reconnues",
        toCheck: "À vérifier",
      },
      bulletins: {
        title: "Bulletins avec QR anti\u2011fraude", // trait d’union insécable
        text: "Chaque bulletin PDF porte un QR code signé. Parent, autre établissement ou employeur\u00a0: n’importe qui le scanne avec son téléphone pour vérifier qu’il est authentique.",
        document: "Bulletin scolaire",
        verified: "Document authentique",
      },
      inscription: {
        title: "Inscription par photo",
        text: "Photographiez l’acte de naissance\u00a0: nom, date et lieu de naissance, noms des parents sont pré-remplis. Vous vérifiez, le matricule et le reçu suivent.",
      },
      impayes: {
        title: "Suivi des impayés",
        text: "Fixez les frais par classe et enregistrez chaque versement\u00a0: les élèves en retard de paiement sont listés automatiquement, avec leur solde.",
      },
      mobile: {
        title: "Pensé pour le téléphone",
        text: "Novaskul fonctionne dans le navigateur d’un téléphone, d’une tablette ou d’un ordinateur. Rien à installer.",
      },
    },
    howItWorks: {
      eyebrow: "Comment ça marche",
      title: "Opérationnel en trois étapes",
      lead: "Nous vous accompagnons de la première démo jusqu’à vos premiers bulletins.",
      stepLabel: "Étape",
      steps: {
        demo: {
          title: "Demandez une démo",
          text: "Nous vous présentons Novaskul à partir de vos besoins\u00a0: notes, bulletins, scolarité.",
        },
        setup: {
          title: "Nous configurons votre établissement",
          text: "Classes, matières, enseignants, frais de scolarité\u00a0: nous mettons votre établissement en place avec vous.",
        },
        bulletins: {
          title: "Éditez vos premiers bulletins",
          text: "Les enseignants saisissent ou scannent leurs notes, puis vous générez les bulletins PDF de chaque classe.",
        },
      },
    },
    pricing: {
      eyebrow: "Tarifs",
      title: "Un prix qui suit la taille de votre établissement",
      lead: "Vous payez par espace et par trimestre, selon votre nombre d’élèves. Gratuit jusqu’à 50 élèves.",
      from: "dès",
      perTerm: "FCFA / trimestre",
      free: "Gratuit",
      perEspace: "par espace",
      tiers: {
        decouverte: { name: "Découverte", note: "Les 3 espaces inclus" },
        essentiel: { name: "Essentiel" },
        etablissement: { name: "Établissement" },
        grand: { name: "Grand établissement" },
      },
      upTo: "Jusqu’à {max} élèves",
      range: "{min} à {max} élèves",
      beyond: "Au-delà de {max} élèves\u00a0: sur devis",
      discounts: "Pack des 3 espaces\u00a0: −{pack}\u00a0% · Paiement annuel\u00a0: −{annual}\u00a0%",
      note: "Prix par espace et par trimestre.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      mobileMoneyFees: "Hors frais de transaction Mobile Money.",
      cta: "Voir les tarifs détaillés",
    },
    security: {
      eyebrow: "Sécurité et confiance",
      title: "Des données protégées, des bulletins vérifiables",
      lead: "Novaskul applique des règles strictes sur qui voit quoi, et chaque bulletin se contrôle d’un simple scan.",
      roles: {
        title: "Accès par rôle",
        text: "Chaque enseignant ne voit que les élèves et les notes de ses classes\u00a0; encaissements, comptabilité et salaires sont réservés à la direction.",
      },
      verify: {
        title: "Bulletins vérifiables",
        text: "Le QR code signé de chaque bulletin mène à une page de vérification publique\u00a0: un bulletin modifié ou inventé est aussitôt repéré.",
      },
      hosting: {
        title: "Hébergé sur Google Cloud (Europe)",
        text: "Vos données sont hébergées sur Google Cloud, en Europe. Toutes les modifications passent par le serveur, qui vérifie les droits de chacun.",
      },
    },
    testimonials: {
      eyebrow: "Témoignages",
      title: "Ils nous font confiance",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Questions fréquentes",
      contactPrompt: "Une autre question\u202f?",
      contactLink: "Écrivez-nous sur WhatsApp",
      items: [
        {
          q: "Novaskul est-il vraiment gratuit jusqu’à 50 élèves\u202f?",
          a: "Oui. Jusqu’à 50 élèves, Novaskul est gratuit, avec les trois espaces inclus\u00a0: Pédagogie, Finances et Pilotage. Au-delà, le prix dépend de votre nombre d’élèves et des espaces choisis.",
        },
        {
          q: "Puis-je utiliser un seul espace, par exemple seulement les bulletins\u202f?",
          a: "Oui. Le socle (inscriptions, classes et matières, comptes enseignants) est toujours inclus, et vous activez uniquement les espaces utiles\u00a0: Pédagogie pour les notes et les bulletins, Finances pour la scolarité et la caisse, Pilotage pour les chiffres clés. Vous pourrez en ajouter d’autres plus tard.",
        },
        {
          q: "Les bulletins sont-ils bilingues\u202f?",
          a: "En partie\u00a0: l’en-tête officiel et la mention de vérification sont bilingues\u00a0; le reste du bulletin est en français pour l’instant. C’est le cas de chaque bulletin PDF, au primaire comme au secondaire.",
        },
        {
          q: "L’application est-elle disponible en anglais\u202f?",
          a: "L’application est en français pour l’instant\u00a0; les bulletins ont un en-tête officiel bilingue.",
        },
        {
          q: "Mes données sont-elles en sécurité\u202f?",
          a: "Les données sont hébergées sur Google Cloud, en Europe. Chaque utilisateur n’accède qu’à ce que son rôle autorise\u00a0: chaque enseignant ne voit que les élèves et les notes de ses classes\u00a0; encaissements, comptabilité et salaires sont réservés à la direction. Toutes les modifications passent par le serveur, qui vérifie ces droits.",
        },
        {
          q: "Novaskul fonctionne-t-il sur téléphone\u202f?",
          a: "Oui. Novaskul s’utilise dans le navigateur d’un téléphone, d’une tablette ou d’un ordinateur, sans rien installer. Les enseignants peuvent même photographier leurs fiches de notes directement avec leur téléphone.",
        },
        {
          q: "Comment démarrer\u202f?",
          a: "Demandez une démo sur ce site ou sur WhatsApp. Nous vous présentons Novaskul, puis nous créons et configurons votre établissement avec vous\u00a0: classes, matières, enseignants. Vous pouvez ensuite saisir les notes et éditer vos premiers bulletins.",
        },
        {
          q: "Qui peut vérifier un bulletin\u202f?",
          a: "Tout le monde. Il suffit de scanner le QR code du bulletin avec un téléphone\u00a0: la page de vérification confirme que le document est authentique et affiche l’établissement, l’élève, son matricule, sa moyenne et son rang.",
        },
      ],
    },
    finalCta: {
      title: "Prêt à simplifier la gestion de votre école\u202f?",
      text: "Demandez une démo\u00a0: nous vous présentons Novaskul et mettons votre établissement en place avec vous. Gratuit jusqu’à 50 élèves.",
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

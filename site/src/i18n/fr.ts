/**
 * Dictionnaire de référence (FR). `en.ts` est typé `Dict = typeof fr` : une clé manquante ou en
 * trop dans l'anglais fait échouer `astro check`. Les tâches suivantes ajoutent leurs sections ici
 * et dans `en.ts`.
 */

/** Statut d'une fonctionnalité sur les pages espaces (table de vérité du plan, tâche 10). */
export type FeatureStatus = "disponible" | "bientot";

export interface EspaceFeature {
  title: string;
  text: string;
  status: FeatureStatus;
}

export interface EspaceContent {
  /** Surtitre de la page (« Espace Pédagogie »). */
  eyebrow: string;
  name: string;
  tagline: string;
  /** Paragraphe d'introduction sous le titre. */
  lead: string;
  seoTitle: string;
  seoDescription: string;
  /** Ce qui relie cet espace aux deux autres. */
  connected: string;
  features: EspaceFeature[];
}

/** Section d'une page légale : `{email}`, `{privacy}`, `{mentions}`, `{terms}` et `{pricing}` deviennent des liens. */
export interface LegalSection {
  heading: string;
  paragraphs: string[];
  items?: string[];
}

export interface LegalContent {
  seoTitle: string;
  seoDescription: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}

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
    switchLanguageLabel: "English : passer le site en anglais",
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
    ctaStartFree: "Commencer gratuitement",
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
      // Illustration du scanner IA (colonne droite du héros), décorative : une seule étiquette.
      scanner: {
        label:
          "Illustration : une fiche de notes papier scannée, les notes reconnues automatiquement",
        sheet: "Fiche de notes",
        recognized: "Notes reconnues",
        toCheck: "À vérifier",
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
      // Maquette en CSS de l'écran d'accueil des espaces (entre l'intro et les cartes).
      mock: {
        label: "Illustration des espaces Novaskul",
        heading: "Vos espaces",
        school: { title: "Mon école", text: "Élèves, classes, enseignants" },
        pedagogie: { title: "Pédagogie", text: "Notes et bulletins" },
        finances: { title: "Finances", text: "Scolarité et caisse" },
        pilotage: { title: "Pilotage", text: "Effectifs et résultats" },
      },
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
      perEspace: "par espace",
      // Noms des paliers, « Gratuit », fourchettes d'effectif, remises et mention des frais :
      // partagés avec la page tarifs, dans `pricing` (plus bas).
      note: "Prix par espace et par trimestre.",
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
          a: "Jusqu’à 50 élèves, inscrivez votre établissement vous-même avec le bouton «\u00a0Commencer gratuitement\u00a0»\u00a0: il est prêt en une minute, sans carte bancaire. Au-delà, demandez une démo sur ce site ou sur WhatsApp\u00a0: nous vous présentons Novaskul, puis nous configurons votre établissement avec vous (classes, matières, enseignants).",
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
  // Page tarifs et calculateur (spec §5). Les montants, les paliers et les remises viennent de
  // `@nova-school/pricing` (valeurs d'exemple) : aucun prix n'est écrit ici. Les noms de paliers
  // et les libellés ci-dessous sont aussi lus par l'accueil (`PricingPreview`) et par le JSON-LD.
  // L'application est en français pour l'instant : on ne prétend pas le contraire ici. Aucune
  // mention de Mobile Money tant que `site.mobileMoneyLive` est faux. Typographie : espace
  // insécable (\u00a0) avant « : » et « % », espace fine insécable (\u202f) avant « ? ».
  pricing: {
    seoTitle: "Tarifs : gratuit jusqu’à 50 élèves — Novaskul",
    seoDescription:
      "Les tarifs de Novaskul par espace et par trimestre, selon le nombre d’élèves de votre établissement. Gratuit jusqu’à 50 élèves\u00a0: calculez votre devis en ligne.",
    hero: {
      eyebrow: "Tarifs",
      title: "Un prix qui suit la taille de votre établissement",
      lead: "Vous payez chaque espace séparément, par trimestre ou pour l’année scolaire, selon votre nombre d’élèves. Gratuit jusqu’à 50 élèves, les trois espaces inclus.",
    },
    // Libellés partagés avec l'accueil et le JSON-LD.
    tiers: {
      decouverte: { name: "Découverte", note: "Les 3 espaces inclus" },
      essentiel: { name: "Essentiel" },
      etablissement: { name: "Établissement" },
      grand: { name: "Grand établissement" },
      sur_devis: { name: "Sur devis" },
    },
    free: "Gratuit",
    upTo: "Jusqu’à {max} élèves",
    range: "{min} à {max} élèves",
    moreThan: "Plus de {max} élèves",
    beyond: "Au-delà de {max} élèves\u00a0: sur devis",
    discounts: "Pack des 3 espaces\u00a0: −{pack}\u00a0% · Paiement annuel\u00a0: −{annual}\u00a0%",
    perTrimestre: "/ trimestre",
    perAnnee: "/ année scolaire",
    fees: {
      neutral: "Hors frais de transaction éventuels.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      mobileMoney: "Hors frais de transaction Mobile Money.",
    },
    grid: {
      title: "Les prix par palier",
      lead: "Votre palier dépend du nombre d’élèves de votre établissement. Chaque espace se souscrit séparément.",
      caption: "Prix par espace et par trimestre, en FCFA, selon le nombre d’élèves",
      tierColumn: "Nombre d’élèves",
      note: "Prix par espace et par trimestre, hors frais de transaction éventuels.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      noteMobileMoney: "Prix par espace et par trimestre, hors frais de transaction Mobile Money.",
    },
    calculator: {
      title: "Calculez votre devis",
      lead: "Indiquez votre nombre d’élèves et les espaces souhaités\u00a0: le prix s’affiche en direct.",
      noscript:
        "Le calculateur a besoin de JavaScript. La grille ci-dessus donne tous les prix\u00a0; vous pouvez aussi demander une démo, nous établissons votre devis avec vous.",
      studentsLabel: "Nombre d’élèves",
      studentsInvalid: "Indiquez un nombre d’élèves entre 1 et {max}",
      tierLine: "Palier\u00a0: {name} · {range}",
      espacesLegend: "Espaces souhaités",
      espacesMin: "Choisissez au moins un espace",
      periodLegend: "Période de paiement",
      periodTrimestre: "Trimestre",
      periodAnnee: "Année scolaire (−{annual}\u00a0%)",
      resultTitle: "Votre estimation",
      savings: "Vous économisez {amount}",
      freeNote: "Jusqu’à {max} élèves, les 3 espaces inclus",
      devisNote:
        "Au-delà de {max} élèves, nous établissons un devis adapté à votre établissement.",
      demo: "Demander une démo avec cette offre",
      emptyResult: "Le prix s’affiche dès que le nombre d’élèves est valide.",
    },
    notes: {
      title: "Bon à savoir",
      items: [
        {
          q: "Comment fonctionne le paiement\u202f?",
          a: "Vous payez chaque espace séparément, pour un trimestre ou pour l’année scolaire ({terms} trimestres), au choix. Le paiement à l’année scolaire donne droit à une remise, visible dans le calculateur.",
        },
        {
          q: "Que se passe-t-il à la fin de la période\u202f?",
          a: "Le renouvellement est manuel\u00a0: rien n’est reconduit automatiquement. À la fin du trimestre ou de l’année scolaire, vous décidez de renouveler votre abonnement.",
        },
        {
          q: "Puis-je ajouter un espace plus tard\u202f?",
          a: "Oui. Commencez par l’espace qui vous est le plus utile et ajoutez les autres plus tard\u00a0: ils partagent les mêmes élèves, classes et enseignants.",
        },
        {
          q: "Et si mon établissement dépasse {max} élèves\u202f?",
          a: "Au-delà de {max} élèves, le prix est établi sur devis. Demandez une démo\u00a0: nous étudions votre situation avec vous.",
        },
      ],
    },
    finalCta: {
      title: "Besoin d’aide pour choisir vos espaces\u202f?",
      text: "Demandez une démo\u00a0: nous vous aidons à choisir les espaces utiles à votre établissement et à mettre votre école en place. Gratuit jusqu’à 50 élèves.",
    },
  },
  // Pages espaces (spec §5). Mêmes règles que l'accueil : seules les fonctionnalités `disponible`
  // de la table de vérité (plan, tâche 10) sont revendiquées, les autres portent `bientot`.
  // L'application est en français pour l'instant : seuls l'en-tête officiel et la mention de
  // vérification des bulletins sont bilingues. Pas de relances automatiques : seul le suivi des
  // impayés existe. Aucune mention de Mobile Money tant que `site.mobileMoneyLive` est faux.
  espaces: {
    ui: {
      featuresTitle: "Ce que vous pouvez faire",
      soon: "Bientôt",
      included: {
        title: "Inclus dans tous les espaces",
        text: "Quel que soit l’espace que vous activez, le socle est là : élèves, classes et enseignants sont saisis une seule fois.",
      },
      connected: {
        title: "Connecté aux autres espaces",
      },
      cta: {
        title: "Voyez l’espace {name} en démo",
        text: "Nous vous présentons Novaskul et mettons votre établissement en place avec vous. Gratuit jusqu’à 50 élèves.",
      },
    },
    pedagogie: {
      eyebrow: "Espace Pédagogie",
      name: "Pédagogie",
      tagline: "Des notes aux bulletins, sans rien recopier.",
      lead: "Les enseignants saisissent ou scannent leurs notes, puis l’administration édite les bulletins PDF de chaque classe, chacun avec son QR de vérification.",
      seoTitle: "Pédagogie : notes, scanner IA et bulletins — Novaskul",
      seoDescription:
        "Saisie des notes, scanner IA des fiches, bulletins PDF primaire et secondaire avec QR de vérification : l’espace Pédagogie de Novaskul pour les écoles du Cameroun.",
      connected:
        "Élèves, classes et enseignants sont les mêmes dans les trois espaces : les notes saisies ici alimentent les résultats de classe de Pilotage, et la scolarité de chaque élève se suit dans Finances.",
      features: [
        {
          title: "Saisie des notes",
          text: "Chaque enseignant saisit les notes des classes et des matières qui lui sont confiées, depuis un téléphone ou un ordinateur.",
          status: "disponible",
        },
        {
          title: "Scanner IA des fiches de notes",
          text: "Photographiez la fiche papier remplie : l’IA lit chaque note, l’associe au bon élève et signale ce qui reste à vérifier avant validation.",
          status: "disponible",
        },
        {
          title: "Fiches vierges avec QR",
          text: "Imprimez une fiche de notes vierge par classe et par matière, avec la liste des élèves. Son QR code l’identifie au moment du scan et évite d’enregistrer des notes dans la mauvaise classe.",
          status: "disponible",
        },
        {
          title: "Corrections de notes validées",
          text: "Une note validée peut être corrigée sur demande : l’enseignant la signale, l’administration de l’école approuve ou refuse.",
          status: "disponible",
        },
        {
          title: "Bulletins PDF primaire et secondaire",
          text: "Moyennes et rangs calculés pour toute la classe, puis un bulletin PDF par élève, au modèle du primaire ou du secondaire, avec l’en-tête officiel en français et en anglais.",
          status: "disponible",
        },
        {
          title: "QR de vérification publique",
          text: "Chaque bulletin porte un QR code signé. Il mène à une page publique qui confirme l’authenticité du document et affiche l’établissement, l’élève, son matricule, sa moyenne et son rang.",
          status: "disponible",
        },
        {
          title: "Paramétrage du bulletin",
          text: "Adaptez le bulletin à votre établissement : séquences de chaque période, seuil de réussite, rubriques de discipline, décisions du conseil de classe.",
          status: "disponible",
        },
      ],
    } satisfies EspaceContent,
    finances: {
      eyebrow: "Espace Finances",
      name: "Finances",
      tagline: "La scolarité et la caisse, enfin claires.",
      lead: "Fixez les frais de chaque classe, encaissez chaque versement avec son reçu, et gardez comptabilité et salaires au même endroit. Chaque enseignant ne voit que les élèves et les notes de ses classes ; encaissements, comptabilité et salaires sont réservés à la direction.",
      seoTitle: "Finances : scolarité, caisse et comptabilité — Novaskul",
      seoDescription:
        "Frais de scolarité par classe, encaissements avec reçu, suivi des impayés, comptabilité, salaires et rapport financier : l’espace Finances de Novaskul.",
      connected:
        "Les élèves et les classes sont partagés avec Pédagogie, et Pilotage reprend les impayés dans sa vue d’ensemble. Une seule fiche par élève, sans double saisie.",
      features: [
        {
          title: "Frais de scolarité par classe",
          text: "Définissez le montant de la scolarité de chaque classe, puis découpez-le en tranches avec leurs échéances.",
          status: "disponible",
        },
        {
          title: "Encaissements avec reçu",
          text: "Chaque versement est enregistré avec un numéro de reçu séquentiel et un reçu PDF, et le solde de l’élève est mis à jour aussitôt.",
          status: "disponible",
        },
        {
          title: "Relevé par élève",
          text: "L’historique des versements d’un élève, le total payé et le solde restant dû, à jour à tout moment.",
          status: "disponible",
        },
        {
          title: "Suivi des impayés",
          text: "La liste des élèves en retard de paiement, avec leur classe, leur solde et la dernière tranche échue.",
          status: "disponible",
        },
        {
          title: "Écritures comptables",
          text: "Les versements de scolarité et les salaires payés alimentent le journal comptable ; vous y ajoutez vos autres recettes et dépenses.",
          status: "disponible",
        },
        {
          title: "Salaires du personnel",
          text: "Enregistrez le personnel rémunéré et son salaire, puis chaque paiement de salaire, qui s’inscrit en dépense dans la comptabilité.",
          status: "disponible",
        },
        {
          title: "Rapport financier",
          text: "Recettes, dépenses et solde sur la période de votre choix, avec le détail par catégorie.",
          status: "disponible",
        },
      ],
    } satisfies EspaceContent,
    pilotage: {
      eyebrow: "Espace Pilotage",
      name: "Pilotage",
      tagline: "Les chiffres clés de votre établissement, d’un coup d’œil.",
      lead: "Effectifs, résultats de classe et impayés réunis au même endroit, pour décider sans fouiller dans les registres. D’autres indicateurs arrivent bientôt.",
      seoTitle: "Pilotage : effectifs, résultats et impayés — Novaskul",
      seoDescription:
        "Effectifs et quota en temps réel, moyennes et rangs par classe, vue d’ensemble des impayés : l’espace Pilotage de Novaskul pour piloter votre établissement.",
      connected:
        "Pilotage s’appuie sur les notes saisies dans Pédagogie pour les résultats de classe, et sur les versements enregistrés dans Finances pour la vue des impayés.",
      features: [
        {
          title: "Effectifs et quota en temps réel",
          text: "Suivez le nombre d’élèves inscrits par rapport au quota de votre établissement, en temps réel.",
          status: "disponible",
        },
        {
          title: "Résultats de classe",
          text: "Moyennes et rangs de chaque classe, pour voir où en sont vos élèves à chaque période.",
          status: "disponible",
        },
        {
          title: "Vue des impayés",
          text: "Les élèves en retard de paiement et leurs soldes, rassemblés dans une vue d’ensemble.",
          status: "disponible",
        },
        {
          title: "Tendances d’une année sur l’autre",
          text: "Suivez l’évolution de votre établissement d’une année scolaire à l’autre.",
          status: "bientot",
        },
        {
          title: "Statistiques comparées",
          text: "Comparez les résultats entre classes et entre matières pour repérer ce qui progresse et ce qui coince.",
          status: "bientot",
        },
        {
          title: "Tableaux de bord personnalisés",
          text: "Composez votre propre tableau de bord avec les indicateurs qui comptent pour votre direction.",
          status: "bientot",
        },
      ],
    } satisfies EspaceContent,
  },
  // Pages légales (spec §5, §12). Modèles à faire relire par un juriste avant la mise en ligne.
  // Les champs d'identité inconnus sont des marqueurs `[À COMPLÉTER : …]`, repérés par la
  // vérification de lancement ; `{email}`, `{privacy}`, `{mentions}`, `{terms}` et `{pricing}`
  // sont remplacés par des liens par `LegalPage.astro`.
  legal: {
    // À VALIDER : relecture juridique avant mise en ligne
    lastUpdatedLabel: "Dernière mise à jour :",
    lastUpdated: "octobre 2026",
    relatedTitle: "Voir aussi",
    mentions: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : coordonnées complètes de l’hébergeur (Google Firebase Hosting)
      seoTitle: "Mentions légales — Novaskul",
      seoDescription: "Mentions légales de Novaskul : éditeur du site, hébergeur et contact.",
      title: "Mentions légales",
      intro:
        "Conformément à la réglementation camerounaise applicable, voici les informations légales relatives au site Novaskul.",
      sections: [
        {
          heading: "Éditeur du site",
          paragraphs: ["Le site Novaskul est édité par :"],
          items: [
            "Raison sociale : [À COMPLÉTER : raison sociale]",
            "RCCM (registre du commerce et du crédit mobilier) : [À COMPLÉTER : RCCM]",
            "NIU (numéro d’identifiant unique) : [À COMPLÉTER : NIU]",
            "Adresse : [À COMPLÉTER : adresse]",
            "E-mail : {email}",
          ],
        },
        {
          heading: "Hébergement",
          paragraphs: ["Le site est hébergé par Google Firebase Hosting, un service de Google Cloud."],
        },
        {
          heading: "Propriété intellectuelle",
          paragraphs: [
            "Les textes, visuels, logos et autres éléments du site sont protégés. Sauf mention contraire, toute reproduction ou réutilisation sans l’accord écrit préalable de l’éditeur est interdite.",
          ],
        },
        {
          heading: "Responsabilité",
          paragraphs: [
            "L’éditeur s’efforce de publier des informations exactes et à jour, sans pouvoir garantir l’absence d’erreur ou d’omission.",
            "Les fonctionnalités signalées « Bientôt » ne sont pas encore disponibles : leur contenu et leur calendrier peuvent évoluer.",
          ],
        },
        {
          heading: "Données personnelles",
          paragraphs: [
            "La collecte et le traitement des données personnelles sont décrits dans la page {privacy}.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["Pour toute question sur le site ou sur ces mentions : {email}."],
        },
      ],
    } satisfies LegalContent,
    confidentialite: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : suppression automatique des demandes de démo 12 mois après l’envoi (TTL Firestore sur leads.expiresAt) et de leur copie e-mail (à purger dans la boîte de réception)
      seoTitle: "Politique de confidentialité — Novaskul",
      seoDescription:
        "Données collectées par le formulaire de démo Novaskul, finalité, durée de conservation, vos droits et prestataires : aucun cookie sur ce site.",
      title: "Politique de confidentialité",
      intro:
        "Cette page explique quelles données personnelles Novaskul collecte lorsque vous demandez une démo, pourquoi, combien de temps elles sont conservées et comment exercer vos droits. Elle s’inscrit dans le cadre de la réglementation camerounaise applicable en matière de protection des données personnelles.",
      sections: [
        {
          heading: "Responsable du traitement",
          paragraphs: [
            "Le responsable du traitement est l’éditeur du site, dont l’identité figure dans les {mentions}.",
            "Pour toute question sur vos données : {email}.",
          ],
        },
        {
          heading: "Données collectées",
          paragraphs: [
            "Novaskul ne collecte de données personnelles que par le formulaire de demande de démo. Lorsque vous l’envoyez, les informations suivantes sont enregistrées :",
          ],
          items: [
            "votre nom complet et votre fonction (fondateur, directeur, censeur, économe ou autre)",
            "le nom, la ville et le type de votre établissement (primaire, secondaire ou supérieur)",
            "le nombre d’élèves, sous forme de tranche, et les espaces qui vous intéressent",
            "votre numéro de téléphone",
            "votre adresse e-mail et votre message, si vous choisissez de les renseigner",
            "si vous venez du calculateur de tarifs, les paramètres de votre simulation (nombre d’élèves, espaces, période)",
            "la langue du site et la page depuis laquelle vous avez envoyé la demande",
            "la date de la demande et la trace de votre consentement",
            "une empreinte chiffrée de votre adresse IP, utilisée contre les envois abusifs : votre adresse IP elle-même n’est jamais stockée en clair dans notre base de données",
          ],
        },
        {
          heading: "Pourquoi nous les utilisons",
          paragraphs: [
            "Ces données servent uniquement à traiter votre demande : vous recontacter (téléphone, message ou e-mail) pour vous présenter Novaskul et organiser la démonstration. L’empreinte de l’adresse IP sert uniquement à limiter les envois abusifs du formulaire.",
            "Elles ne sont ni vendues ni cédées à des fins publicitaires.",
          ],
        },
        {
          heading: "Base légale",
          paragraphs: [
            "Le traitement repose sur votre consentement, que vous exprimez en cochant la case prévue avant l’envoi du formulaire. Vous pouvez retirer ce consentement à tout moment en écrivant à {email}.",
          ],
        },
        {
          heading: "Durée de conservation",
          paragraphs: [
            "Votre demande est supprimée automatiquement 12 mois après son envoi, sauf si elle aboutit à un abonnement.",
            "Pour la traiter, une copie de votre demande est envoyée par e-mail à l’équipe Novaskul ; cette copie est supprimée dans le même délai.",
            "Si vous devenez client, ces informations sont conservées avec le dossier de votre établissement pendant la durée de la relation commerciale (voir les {terms}).",
          ],
        },
        {
          heading: "Vos droits",
          paragraphs: [
            "Vous pouvez à tout moment demander l’accès à vos données, leur rectification ou leur effacement, et retirer votre consentement, en écrivant à {email}. Nous répondons dans les meilleurs délais.",
            "Vous pouvez aussi adresser une réclamation à l’autorité compétente en matière de protection des données personnelles.",
          ],
        },
        {
          heading: "Prestataires",
          paragraphs: [
            "Pour faire fonctionner le site et traiter les demandes, Novaskul s’appuie sur les prestataires suivants, qui interviennent pour son compte et peuvent traiter des données hors du Cameroun :",
          ],
          items: [
            "Google Cloud (Firebase) : hébergement du site, exécution du formulaire et stockage des demandes de démo",
            "Resend : envoi de l’e-mail qui nous notifie votre demande",
            "Cloudflare : mesure d’audience du site (Cloudflare Web Analytics), sans cookie",
          ],
        },
        {
          heading: "Messagerie WhatsApp",
          paragraphs: [
            "Si vous nous écrivez avec le bouton WhatsApp, votre message est géré par WhatsApp selon ses propres conditions, en dehors de ce site.",
          ],
        },
        {
          heading: "Cookies",
          paragraphs: [
            "Ce site n’utilise aucun cookie ; il n’affiche donc pas de bandeau de consentement. La mesure d’audience de Cloudflare fonctionne sans cookie.",
          ],
        },
      ],
    } satisfies LegalContent,
    cgv: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : TVA et régime fiscal applicable aux prix
      seoTitle: "Conditions générales de vente — Novaskul",
      seoDescription:
        "Conditions générales de vente de Novaskul : abonnement par palier et par espace, durée d’un trimestre ou d’un an, renouvellement manuel, prix en FCFA.",
      title: "Conditions générales de vente",
      intro:
        "Ces conditions décrivent comment un établissement souscrit à Novaskul et ce que comprend l’abonnement.",
      sections: [
        {
          heading: "Objet",
          paragraphs: [
            "Les présentes conditions générales de vente (CGV) s’appliquent à tout abonnement à Novaskul, logiciel de gestion scolaire en ligne, souscrit par un établissement d’enseignement (le « Client ») auprès de l’éditeur du site, identifié dans les {mentions} (l’« Éditeur »).",
          ],
        },
        {
          heading: "Le service",
          paragraphs: [
            "Novaskul se compose d’un socle (inscriptions, classes et matières, comptes enseignants et affectations), toujours inclus, et de trois espaces qui s’activent séparément ou ensemble : Pédagogie, Finances et Pilotage.",
            "Les fonctionnalités signalées « Bientôt » ne sont pas encore disponibles et ne font pas partie de l’abonnement tant qu’elles ne sont pas publiées.",
          ],
        },
        {
          heading: "Abonnement par palier et par espace",
          paragraphs: [
            "L’abonnement se souscrit par espace. Son prix dépend du palier correspondant au nombre d’élèves de l’établissement : la grille est publiée sur la page {pricing}.",
            "Jusqu’à 50 élèves, Novaskul est gratuit, avec les trois espaces inclus. Au-delà du dernier palier de la grille, le prix est établi sur devis.",
            "Une remise s’applique lorsque les trois espaces sont souscrits ensemble (pack), ainsi qu’en cas de paiement annuel. Les remises en vigueur sont indiquées sur la page {pricing}.",
          ],
        },
        {
          heading: "Durée et renouvellement",
          paragraphs: [
            "L’abonnement est souscrit pour un trimestre ou pour une année, au choix du Client.",
            "Il n’est pas reconduit automatiquement : le renouvellement est manuel et relève du Client. Sans renouvellement, l’abonnement prend fin à l’issue de la période en cours.",
          ],
        },
        {
          heading: "Prix et paiement",
          paragraphs: [
            "Tous les prix sont indiqués en FCFA, hors frais de transaction éventuels.",
            "Le prix applicable est celui de la grille en vigueur à la date de souscription ou, à défaut, celui du devis accepté par le Client. Le paiement s’effectue selon les modalités convenues lors de la souscription.",
          ],
        },
        {
          heading: "Souscription et mise en service",
          paragraphs: [
            "Après une démo, la souscription est confirmée par un écrit accepté par le Client (devis, e-mail ou message). L’Éditeur crée ensuite l’établissement du Client sur Novaskul et le configure avec lui : classes, matières, enseignants.",
          ],
        },
        {
          heading: "Données du Client",
          paragraphs: [
            "Le Client reste responsable des données qu’il enregistre dans Novaskul (élèves, parents, personnels, notes, paiements) et de l’exactitude de leur contenu. L’Éditeur les héberge et les traite pour le compte du Client, uniquement pour fournir le service.",
            "Les données personnelles collectées sur ce site lors d’une demande de démo sont décrites dans la page {privacy}.",
          ],
        },
        {
          heading: "Responsabilité",
          paragraphs: [
            "L’Éditeur s’efforce d’assurer la disponibilité du service, sans pouvoir garantir l’absence d’interruption ou d’erreur. Le Client est responsable de l’usage de ses comptes et de la confidentialité de ses identifiants.",
          ],
        },
        {
          heading: "Droit applicable et litiges",
          paragraphs: [
            "Les présentes CGV sont régies par le droit camerounais. En cas de litige, les parties recherchent d’abord une solution amiable ; à défaut, les juridictions camerounaises compétentes sont saisies.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["Pour toute question sur ces conditions : {email}."],
        },
      ],
    } satisfies LegalContent,
  },
  // Formulaire de démo et pages « demo » / « merci » (spec §7). `errors` donne le message de chaque
  // code d'erreur ({min} et {max} reçoivent les limites du champ) ; `fieldErrors` les surcharge pour
  // un champ précis. L'application est en français pour l'instant : on ne prétend pas le contraire
  // ici. Typographie : espace insécable ( ) avant « : », espace fine insécable ( ) avant « ? ».
  form: {
    seoTitle: "Demander une démo — Novaskul",
    seoDescription:
      "Demandez une démo de Novaskul : présentez-nous votre établissement, nous vous rappelons sous 24 h ouvrées. Gratuit jusqu’à 50 élèves.",
    page: {
      eyebrow: "Démo",
      title: "Demandez votre démo",
      lead: "Parlez-nous de votre établissement : nous vous rappelons pour vous présenter Novaskul et choisir avec vous les espaces utiles.",
      asideTitle: "Vous préférez nous écrire ?",
      asideText: "Écrivez-nous directement sur WhatsApp pour poser vos questions sur Novaskul.",
      points: [
        "Nous vous rappelons sous 24 h ouvrées",
        "Gratuit jusqu’à 50 élèves, les 3 espaces inclus",
        "Vos informations servent uniquement à traiter votre demande",
      ],
    },
    ariaLabel: "Formulaire de demande de démo",
    intro: "Tous les champs sont obligatoires, sauf ceux marqués « facultatif ».",
    optional: "facultatif",
    fallback:
      "Le formulaire s’affiche dans un instant. S’il n’apparaît pas, écrivez-nous sur WhatsApp ou par e-mail à {email}.",
    fields: {
      fullName: "Nom complet",
      role: "Fonction",
      rolePlaceholder: "Choisir une fonction",
      schoolName: "Nom de l’établissement",
      city: "Ville",
      schoolType: "Type d’établissement",
      schoolTypePlaceholder: "Choisir un type",
      studentRange: "Nombre d’élèves",
      studentRangePlaceholder: "Choisir une tranche",
      interests: "Espaces qui vous intéressent",
      phone: "Téléphone",
      phoneHint: "Ex. 6 99 12 34 56 ou +237 6 99 12 34 56",
      email: "E-mail",
      message: "Message",
      consent: "J’accepte d’être recontacté",
      consentHint: "Vos informations servent uniquement à traiter votre demande.",
      privacyLink: "Politique de confidentialité",
      newTab: "(s’ouvre dans un nouvel onglet)",
      honeypot: "Ne pas remplir",
    },
    roles: {
      fondateur: "Fondateur",
      directeur: "Directeur",
      censeur: "Censeur",
      econome: "Économe",
      autre: "Autre",
    },
    schoolTypes: {
      primaire: "Primaire",
      secondaire: "Secondaire",
      superieur: "Supérieur",
    },
    studentRanges: {
      "0-50": "Jusqu’à 50 élèves",
      "51-300": "51 à 300 élèves",
      "301-800": "301 à 800 élèves",
      "801-2000": "801 à 2 000 élèves",
      "2000+": "Plus de 2 000 élèves",
    },
    errors: {
      required: "Ce champ est obligatoire.",
      too_short: "Saisissez au moins {min} caractères.",
      too_long: "Saisissez {max} caractères au maximum.",
      invalid: "Cette valeur n’est pas valide.",
    },
    fieldErrors: {
      role: { required: "Choisissez une fonction." },
      schoolType: { required: "Choisissez un type d’établissement." },
      studentRange: { required: "Choisissez une tranche d’élèves." },
      phone: {
        invalid: "Numéro de téléphone invalide.",
      },
      email: { invalid: "Adresse e-mail invalide. Exemple : nom@exemple.com." },
      consent: { required: "Cochez cette case pour que nous puissions vous recontacter." },
    },
    submit: "Envoyer ma demande",
    sending: "Envoi en cours…",
    status: {
      rateLimited: "Trop de demandes envoyées. Réessayez plus tard ou écrivez-nous sur WhatsApp.",
      failed:
        "L’envoi n’a pas abouti. Vos saisies sont conservées : réessayez dans un instant ou écrivez-nous sur WhatsApp.",
      rejected:
        "Votre demande n’a pas pu être validée. Vérifiez les informations saisies, puis réessayez.",
    },
    whatsappSchool: "Établissement : {school}",
    thanks: {
      seoTitle: "Merci — Novaskul",
      seoDescription: "Votre demande de démo Novaskul a bien été envoyée.",
      title: "Merci, nous vous rappelons sous 24 h ouvrées.",
      text: "Votre demande est bien enregistrée. En attendant, vous pouvez aussi nous écrire sur WhatsApp.",
      backHome: "Retour à l’accueil",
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

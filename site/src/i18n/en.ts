import type { Dict } from "./fr";

export const en: Dict = {
  meta: {
    siteName: "Novaskul",
    defaultTitle: "Novaskul — School management software for Cameroon",
    defaultDescription:
      "Grades, report cards with bilingual official headers, school fees and insights in one app for your school. Free for up to 50 students.",
  },
  nav: {
    espaces: "Spaces",
    tarifs: "Pricing",
    faq: "FAQ",
    login: "Log in",
    demo: "Book a demo",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    mainNav: "Main navigation",
    homeLabel: "Novaskul, back to home",
    skipToContent: "Skip to content",
    switchLanguage: "Français",
    switchLanguageLabel: "Switch the site to French",
  },
  footer: {
    tagline: "School management built for schools in Cameroon.",
    product: "Product",
    legal: "Legal",
    contact: "Contact",
    rights: "All rights reserved.",
    mentions: "Legal notice",
    privacy: "Privacy policy",
    terms: "Terms of sale",
    language: "Language",
  },
  common: {
    ctaDemo: "Book a demo",
    ctaPricing: "See pricing",
    ctaLogin: "Log in",
  },
  whatsapp: {
    label: "Chat on WhatsApp",
    defaultMessage: "Hello, I would like a demo of Novaskul for my school.",
  },
  // Home page (spec §5). Only claim features marked "available" in the truth table (plan, task 10).
  home: {
    hero: {
      badge: "Free for up to 50 students",
      titleLead: "Run your whole school.",
      titleAccent: "Or just the report cards.",
      subtitle:
        "Switch on only the spaces you need: Academics, Finance, Insights. Everything stays connected.",
      points: ["Primary and secondary", "On phone or computer", "Nothing to install"],
      mock: {
        label: "Illustration of the Novaskul spaces",
        heading: "Your spaces",
        school: { title: "My school", text: "Students, classes, teachers" },
        pedagogie: { title: "Academics", text: "Grades and report cards" },
        finances: { title: "Finance", text: "Fees and cash desk" },
        pilotage: { title: "Insights", text: "Headcount and results" },
      },
    },
    trust: {
      label: "Built for you",
      items: ["MINESEC", "MINEDUB", "Bilingual report-card headers"],
      // Shown only when `site.mobileMoneyLive` is true (config/site.ts).
      mobileMoney: [
        // À VALIDER : seulement quand le paiement Freemopay est en ligne
        "MTN MoMo",
        // À VALIDER : seulement quand le paiement Freemopay est en ligne
        "Orange Money",
      ],
    },
    beforeAfter: {
      eyebrow: "Before / With Novaskul",
      title: "Less paperwork, more time for your students",
      lead: "The jobs that eat up whole evenings become a few simple steps.",
      beforeLabel: "Before",
      afterLabel: "With Novaskul",
      items: {
        bulletins: {
          topic: "Report cards",
          // À VALIDER : durée (« des jours ») non mesurée
          before:
            "Days spent working out averages and ranks, then filling in every report card by hand.",
          // À VALIDER : durée (« en quelques minutes ») non mesurée
          after:
            "Averages and ranks are calculated for you: PDF report cards for the whole class are ready in minutes.",
        },
        caisse: {
          topic: "Cash desk",
          before:
            "Receipt books, a cash ledger to recount, and balances nobody is quite sure of.",
          after:
            "Every payment comes with a receipt, each student’s statement stays up to date and unpaid fees are listed automatically.",
        },
        inscriptions: {
          topic: "Enrolment",
          before:
            "Every birth certificate copied out by hand, with typos that follow the student for years.",
          after:
            "A photo of the birth certificate fills in the form; the student ID and enrolment receipt are generated for you.",
        },
        fiches: {
          topic: "Grade sheets",
          before:
            "Paper sheets passed from hand to hand, then hundreds of grades typed in one by one.",
          // À VALIDER : durée (« en quelques secondes ») non mesurée
          after:
            "Teachers photograph the completed sheet: AI reads the grades, they check and confirm in seconds.",
        },
      },
    },
    espaces: {
      eyebrow: "Spaces",
      title: "Take only what you need. Everything stays connected.",
      lead: "Each space switches on separately and shares the same students, classes and teachers. Start with one and add the others whenever you like.",
      socle: {
        badge: "Included everywhere",
        title: "The core",
        text: "The shared foundation of every space, always included.",
        features: [
          "Enrolment from a photo of documents",
          "Automatic student ID",
          "Enrolment receipt",
          "Classes and subjects",
          "Teacher accounts and assignments",
        ],
      },
      pedagogie: {
        name: "Academics",
        tagline: "From grades to report cards, without retyping a thing.",
        features: [
          "Grade entry and AI grade-sheet scanner",
          "PDF report cards for primary and secondary",
          "Verification QR code on every report card",
          "Grade corrections approved by the administration",
        ],
        link: "Explore Academics",
      },
      finances: {
        name: "Finance",
        tagline: "School fees and the cash desk, finally clear.",
        features: [
          "School fees per class",
          "Payments with receipts",
          "Student statements and arrears tracking",
          "Accounting, salaries and financial report",
        ],
        link: "Explore Finance",
      },
      pilotage: {
        name: "Insights",
        tagline: "Your school’s key figures at a glance.",
        features: [
          "Live headcount and quota",
          "Class results: averages and ranks",
          "Arrears overview",
        ],
        link: "Explore Insights",
      },
    },
    features: {
      eyebrow: "Key features",
      title: "Tools that change everyday school life",
      lead: "Designed for how Cameroonian schools really work: paper grade sheets, birth certificates, fees paid in instalments.",
      scanner: {
        title: "AI grade-sheet scanner",
        text: "Teachers photograph the completed paper sheet. AI reads every grade, matches it to the right student and flags anything to check before it is confirmed.",
        sheet: "Grade sheet",
        recognized: "Grades recognised",
        toCheck: "To check",
      },
      bulletins: {
        title: "Report cards with anti\u2011fraud QR codes", // non-breaking hyphen
        text: "Every PDF report card carries a signed QR code. Parents, other schools or employers can scan it with any phone to check that it is genuine.",
        document: "Report card",
        verified: "Genuine document",
      },
      inscription: {
        title: "Enrolment from a photo",
        text: "Photograph the birth certificate: name, date and place of birth and parents’ names are filled in for you. You check them, and the student ID and receipt follow.",
      },
      impayes: {
        title: "Arrears tracking",
        text: "Set fees per class and record each payment: students who are behind on fees are listed automatically, with their balance.",
      },
      mobile: {
        title: "Made for phones",
        text: "Novaskul runs in the browser of a phone, tablet or computer. Nothing to install.",
      },
    },
    howItWorks: {
      eyebrow: "How it works",
      title: "Up and running in three steps",
      lead: "We are with you from the first demo to your first report cards.",
      stepLabel: "Step",
      steps: {
        demo: {
          title: "Book a demo",
          text: "We show you Novaskul around your needs: grades, report cards, school fees.",
        },
        setup: {
          title: "We set up your school",
          text: "Classes, subjects, teachers, school fees: we get your school set up together with you.",
        },
        bulletins: {
          title: "Issue your first report cards",
          text: "Teachers enter or scan their grades, then you generate PDF report cards for each class.",
        },
      },
    },
    pricing: {
      eyebrow: "Pricing",
      title: "Pricing that grows with your school",
      lead: "You pay per space and per term, based on your number of students. Free for up to 50 students.",
      from: "from",
      perTerm: "FCFA / term",
      free: "Free",
      perEspace: "per space",
      tiers: {
        decouverte: { name: "Discovery", note: "All 3 spaces included" },
        essentiel: { name: "Essential" },
        etablissement: { name: "School" },
        grand: { name: "Large school" },
      },
      upTo: "Up to {max} students",
      range: "{min} to {max} students",
      beyond: "Over {max} students: custom quote",
      discounts: "3-space bundle: −{pack}% · Annual payment: −{annual}%",
      note: "Prices per space and per term.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      mobileMoneyFees: "Mobile Money transaction fees not included.",
      cta: "See full pricing",
    },
    security: {
      eyebrow: "Security and trust",
      title: "Protected data, verifiable report cards",
      lead: "Novaskul enforces strict rules on who sees what, and every report card can be checked with a single scan.",
      roles: {
        title: "Role-based access",
        text: "Each teacher only sees the students and grades of their own classes; payments, accounting and salaries are reserved for the school’s management.",
      },
      verify: {
        title: "Verifiable report cards",
        text: "Each report card’s signed QR code leads to a public verification page, so an altered or fake report card is spotted straight away.",
      },
      hosting: {
        title: "Hosted on Google Cloud (Europe)",
        text: "Your data is hosted on Google Cloud in Europe. Every change goes through the server, which checks each user’s permissions.",
      },
    },
    testimonials: {
      eyebrow: "Testimonials",
      title: "Schools that trust us",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Frequently asked questions",
      contactPrompt: "Still have a question?",
      contactLink: "Message us on WhatsApp",
      items: [
        {
          q: "Is Novaskul really free for up to 50 students?",
          a: "Yes. Up to 50 students, Novaskul is free, with all three spaces included: Academics, Finance and Insights. Beyond that, the price depends on your number of students and the spaces you choose.",
        },
        {
          q: "Can I use just one space, for example only report cards?",
          a: "Yes. The core (enrolment, classes and subjects, teacher accounts) is always included, and you switch on only the spaces you need: Academics for grades and report cards, Finance for school fees and the cash desk, Insights for key figures. You can add more later.",
        },
        {
          q: "Are report cards bilingual?",
          a: "Partly: the official header and the verification notice are bilingual; the rest of the report card is in French for now. This applies to every PDF report card, primary or secondary.",
        },
        {
          q: "Is the app available in English?",
          a: "The app is in French for now; report cards have a bilingual official header.",
        },
        {
          q: "Is my data secure?",
          a: "Data is hosted on Google Cloud in Europe. Each user only sees what their role allows: each teacher only sees the students and grades of their own classes; payments, accounting and salaries are reserved for the school’s management. Every change goes through the server, which checks these permissions.",
        },
        {
          q: "Does Novaskul work on a phone?",
          a: "Yes. Novaskul runs in the browser of a phone, tablet or computer, with nothing to install. Teachers can even photograph their grade sheets straight from their phone.",
        },
        {
          q: "How do I get started?",
          a: "Book a demo on this site or on WhatsApp. We show you Novaskul, then create and set up your school with you: classes, subjects, teachers. You can then enter grades and issue your first report cards.",
        },
        {
          q: "Who can verify a report card?",
          a: "Anyone. Just scan the report card’s QR code with a phone: the verification page confirms the document is genuine and shows the school, the student, their student ID, average and rank.",
        },
      ],
    },
    finalCta: {
      title: "Ready to simplify how you run your school?",
      text: "Book a demo: we show you Novaskul and set up your school with you. Free for up to 50 students.",
    },
  },
  notFound: {
    title: "Page not found",
    text: "The page you are looking for does not exist or has moved.",
    backHome: "Back to home",
    otherLanguage: "Lire ce site en français",
  },
};

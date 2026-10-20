import type { Dict, EspaceContent, LegalContent } from "./fr";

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
    switchLanguageLabel: "Français : switch the site to French",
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
    ctaStartFree: "Start for free",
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
      scanner: {
        label:
          "Illustration: a paper grade sheet being scanned, with the grades recognised automatically",
        sheet: "Grade sheet",
        recognized: "Grades recognised",
        toCheck: "To check",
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
      mock: {
        label: "Illustration of the Novaskul spaces",
        heading: "Your spaces",
        school: { title: "My school", text: "Students, classes, teachers" },
        pedagogie: { title: "Academics", text: "Grades and report cards" },
        finances: { title: "Finance", text: "Fees and cash desk" },
        pilotage: { title: "Insights", text: "Headcount and results" },
      },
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
      perEspace: "per space",
      // Tier names, « Free », student ranges, discounts and the fees mention are shared with the
      // pricing page, in `pricing` (below).
      note: "Prices per space and per term.",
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
          a: "Up to 50 students, sign your school up yourself with the “Start for free” button: it is ready in a minute, no card needed. Beyond that, book a demo on this site or on WhatsApp: we show you Novaskul, then set up your school with you (classes, subjects, teachers).",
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
  // Pricing page and calculator (spec §5). Amounts, tiers and discounts come from
  // `@nova-school/pricing` (example values): no price is written here. The tier names and labels
  // below are also read by the home page (`PricingPreview`) and by the JSON-LD. The app is in
  // French for now: this page does not claim otherwise. No Mobile Money mention until
  // `site.mobileMoneyLive` is true.
  pricing: {
    seoTitle: "Pricing: free for up to 50 students — Novaskul",
    seoDescription:
      "Novaskul pricing per space and per term, based on your school’s number of students. Free for up to 50 students: work out your quote online.",
    hero: {
      eyebrow: "Pricing",
      title: "Pricing that grows with your school",
      lead: "You pay for each space separately, per term or for the school year, based on your number of students. Free for up to 50 students, all three spaces included.",
    },
    // Labels shared with the home page and the JSON-LD.
    tiers: {
      decouverte: { name: "Discovery", note: "All 3 spaces included" },
      essentiel: { name: "Essential" },
      etablissement: { name: "School" },
      grand: { name: "Large school" },
      sur_devis: { name: "Custom quote" },
    },
    free: "Free",
    upTo: "Up to {max} students",
    range: "{min} to {max} students",
    moreThan: "Over {max} students",
    beyond: "Over {max} students: custom quote",
    discounts: "3-space bundle: −{pack}% · Annual payment: −{annual}%",
    perTrimestre: "/ term",
    perAnnee: "/ school year",
    fees: {
      neutral: "Excluding any transaction fees.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      mobileMoney: "Mobile Money transaction fees not included.",
    },
    grid: {
      title: "Prices by tier",
      lead: "Your tier depends on your school’s number of students. Each space is subscribed to separately.",
      caption: "Price per space and per term, in FCFA, by number of students",
      tierColumn: "Number of students",
      note: "Prices per space and per term, excluding any transaction fees.",
      // À VALIDER : seulement quand le paiement Freemopay est en ligne (affiché si `site.mobileMoneyLive`)
      noteMobileMoney: "Prices per space and per term, Mobile Money transaction fees not included.",
    },
    calculator: {
      title: "Work out your quote",
      lead: "Enter your number of students and the spaces you want: the price updates as you go.",
      noscript:
        "The calculator needs JavaScript. The table above lists every price; you can also book a demo and we will work out your quote with you.",
      studentsLabel: "Number of students",
      studentsInvalid: "Enter a number of students between 1 and {max}",
      tierLine: "Tier: {name} · {range}",
      espacesLegend: "Spaces you want",
      espacesMin: "Choose at least one space",
      periodLegend: "Payment period",
      periodTrimestre: "Term",
      periodAnnee: "School year (−{annual}%)",
      resultTitle: "Your estimate",
      savings: "You save {amount}",
      freeNote: "Up to {max} students, all 3 spaces included",
      devisNote: "Over {max} students, we put together a quote tailored to your school.",
      demo: "Book a demo with this plan",
      emptyResult: "The price appears as soon as the number of students is valid.",
    },
    notes: {
      title: "Good to know",
      items: [
        {
          q: "How does payment work?",
          a: "You pay for each space separately, for one term or for the school year ({terms} terms), as you prefer. Paying for the school year earns a discount, shown in the calculator.",
        },
        {
          q: "What happens at the end of the period?",
          a: "Renewal is manual: nothing is renewed automatically. At the end of the term or the school year, you decide whether to renew your subscription.",
        },
        {
          q: "Can I add a space later?",
          a: "Yes. Start with the space that is most useful to you and add the others later: they share the same students, classes and teachers.",
        },
        {
          q: "What if my school has more than {max} students?",
          a: "Over {max} students, the price is set by custom quote. Book a demo: we will look at your situation with you.",
        },
      ],
    },
    finalCta: {
      title: "Need help choosing your spaces?",
      text: "Book a demo: we help you pick the spaces your school needs and set it up with you. Free for up to 50 students.",
    },
  },
  // Space pages (spec §5). Same rules as the home page: only the "available" features of the truth
  // table (plan, task 10) are claimed, the others are marked `bientot`. The app is in French for
  // now: only the official header and the verification notice of the report cards are bilingual.
  // No automatic reminders: only arrears tracking exists. No Mobile Money mention until
  // `site.mobileMoneyLive` is true.
  espaces: {
    ui: {
      featuresTitle: "What you can do",
      soon: "Coming soon",
      included: {
        title: "Included in every space",
        text: "Whichever space you switch on, the core is there: students, classes and teachers are entered once.",
      },
      connected: {
        title: "Connected to the other spaces",
      },
      cta: {
        title: "See the {name} space in a demo",
        text: "We walk you through Novaskul and set up your school with you. Free for up to 50 students.",
      },
    },
    pedagogie: {
      eyebrow: "Academics space",
      name: "Academics",
      tagline: "From grades to report cards, without retyping a thing.",
      lead: "Teachers enter or scan their grades, then the administration issues each class’s PDF report cards, every one with its own verification QR code.",
      seoTitle: "Academics: grades, AI scanning and report cards — Novaskul",
      seoDescription:
        "Grade entry, AI grade-sheet scanner and PDF report cards for primary and secondary schools, with a verification QR code: the Academics space of Novaskul.",
      connected:
        "Students, classes and teachers are the same in all three spaces: the grades entered here feed the class results in Insights, and each student’s school fees are tracked in Finance.",
      features: [
        {
          title: "Grade entry",
          text: "Each teacher enters the grades for the classes and subjects assigned to them, from a phone or a computer.",
          status: "disponible",
        },
        {
          title: "AI grade-sheet scanner",
          text: "Photograph the completed paper sheet: AI reads every grade, matches it to the right student and flags anything to check before it is confirmed.",
          status: "disponible",
        },
        {
          title: "Blank sheets with a QR code",
          text: "Print a blank grade sheet for each class and subject, with the list of students. Its QR code identifies the sheet when it is scanned, so grades don’t end up in the wrong class.",
          status: "disponible",
        },
        {
          title: "Validated grade corrections",
          text: "A teacher can request a correction to a validated grade; the school’s administration approves or rejects it.",
          status: "disponible",
        },
        {
          title: "PDF report cards, primary and secondary",
          text: "Averages and ranks calculated for the whole class, then one PDF report card per student, in the primary or secondary layout, with the official header in French and English.",
          status: "disponible",
        },
        {
          title: "Public verification QR code",
          text: "Every report card carries a signed QR code. It leads to a public page that confirms the document is genuine and shows the school, the student, their student ID, average and rank.",
          status: "disponible",
        },
        {
          title: "Report card settings",
          text: "Adapt the report card to your school: the sequences in each period, the pass mark, the discipline fields and the class council decisions.",
          status: "disponible",
        },
      ],
    } satisfies EspaceContent,
    finances: {
      eyebrow: "Finance space",
      name: "Finance",
      tagline: "School fees and the cash desk, finally clear.",
      lead: "Set the fees for each class, collect every payment with its receipt, and keep accounting and salaries in one place. Each teacher only sees the students and grades of their own classes; payments, accounting and salaries are reserved for school management.",
      seoTitle: "Finance: school fees, cash desk and accounting — Novaskul",
      seoDescription:
        "School fees per class, payments with receipts, arrears tracking, accounting, salaries and financial report: the Finance space of Novaskul.",
      connected:
        "Students and classes are shared with Academics, and Insights picks up arrears in its overview. One record per student, no double entry.",
      features: [
        {
          title: "School fees per class",
          text: "Set the tuition for each class, then split it into instalments with due dates.",
          status: "disponible",
        },
        {
          title: "Payments with receipts",
          text: "Each payment is recorded with a sequential receipt number and a PDF receipt, and the student’s balance is updated straight away.",
          status: "disponible",
        },
        {
          title: "Statement per student",
          text: "A student’s payment history, total paid and remaining balance, always up to date.",
          status: "disponible",
        },
        {
          title: "Arrears tracking",
          text: "The list of students who are behind on payment, with their class, their balance and the latest instalment due.",
          status: "disponible",
        },
        {
          title: "Accounting entries",
          text: "Tuition payments and salaries paid feed the accounting journal; you add your other income and expenses.",
          status: "disponible",
        },
        {
          title: "Staff salaries",
          text: "Record your paid staff and their salary, then each salary payment, which is entered as an expense in the accounting.",
          status: "disponible",
        },
        {
          title: "Financial report",
          text: "Income, expenses and balance over the period of your choice, broken down by category.",
          status: "disponible",
        },
      ],
    } satisfies EspaceContent,
    pilotage: {
      eyebrow: "Insights space",
      name: "Insights",
      tagline: "Your school’s key figures at a glance.",
      lead: "Headcount, class results and arrears in one place, so you can decide without digging through registers. More indicators are coming soon.",
      seoTitle: "Insights: headcount, results and arrears — Novaskul",
      seoDescription:
        "Live headcount and quota, class averages and ranks, an overview of arrears: the Insights space of Novaskul for running your school.",
      connected:
        "Insights draws on the grades entered in Academics for class results, and on the payments recorded in Finance for the arrears overview.",
      features: [
        {
          title: "Live headcount and quota",
          text: "Follow the number of enrolled students against your school’s quota, in real time.",
          status: "disponible",
        },
        {
          title: "Class results",
          text: "Averages and ranks for each class, to see how your students are doing in every period.",
          status: "disponible",
        },
        {
          title: "Arrears overview",
          text: "Students who are behind on payment and their balances, gathered in one overview.",
          status: "disponible",
        },
        {
          title: "Year-on-year trends",
          text: "Follow how your school evolves from one school year to the next.",
          status: "bientot",
        },
        {
          title: "Comparative statistics",
          text: "Compare results across classes and subjects to spot what is improving and what is struggling.",
          status: "bientot",
        },
        {
          title: "Custom dashboards",
          text: "Build your own dashboard with the indicators that matter to your management team.",
          status: "bientot",
        },
      ],
    } satisfies EspaceContent,
  },
  // Legal pages (spec §5, §12). Templates to be reviewed by a lawyer before going live. Unknown
  // identity fields are `[À COMPLÉTER : …]` markers (kept in French on purpose: the launch check
  // looks for them); `{email}`, `{privacy}`, `{mentions}`, `{terms}` and `{pricing}` become links.
  legal: {
    // À VALIDER : relecture juridique avant mise en ligne
    lastUpdatedLabel: "Last updated:",
    lastUpdated: "October 2026",
    relatedTitle: "See also",
    mentions: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : coordonnées complètes de l’hébergeur (Google Firebase Hosting)
      seoTitle: "Legal notice — Novaskul",
      seoDescription: "Novaskul legal notice: site publisher, host and contact.",
      title: "Legal notice",
      intro:
        "In line with the applicable Cameroonian regulations, here is the legal information about the Novaskul website.",
      sections: [
        {
          heading: "Site publisher",
          paragraphs: ["The Novaskul website is published by:"],
          items: [
            "Company name: [À COMPLÉTER : raison sociale]",
            "RCCM (trade and personal property credit register): [À COMPLÉTER : RCCM]",
            "NIU (unique identification number): [À COMPLÉTER : NIU]",
            "Address: [À COMPLÉTER : adresse]",
            "Email: {email}",
          ],
        },
        {
          heading: "Hosting",
          paragraphs: ["The site is hosted by Google Firebase Hosting, a Google Cloud service."],
        },
        {
          heading: "Intellectual property",
          paragraphs: [
            "The texts, visuals, logos and other elements of the site are protected. Unless stated otherwise, any reproduction or reuse without the publisher’s prior written consent is prohibited.",
          ],
        },
        {
          heading: "Liability",
          paragraphs: [
            "The publisher strives to publish accurate, up-to-date information but cannot guarantee that it is free of errors or omissions.",
            "Features marked “Coming soon” are not yet available: their content and timing may change.",
          ],
        },
        {
          heading: "Personal data",
          paragraphs: [
            "The collection and processing of personal data are described on the {privacy} page.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["For any question about the site or this legal notice: {email}."],
        },
      ],
    } satisfies LegalContent,
    confidentialite: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : suppression automatique des demandes de démo 12 mois après l’envoi (TTL Firestore sur leads.expiresAt) et de leur copie e-mail (à purger dans la boîte de réception)
      seoTitle: "Privacy policy — Novaskul",
      seoDescription:
        "Data collected by the Novaskul demo form, purpose, retention, your rights and service providers: this site uses no cookies.",
      title: "Privacy policy",
      intro:
        "This page explains which personal data Novaskul collects when you request a demo, why, how long it is kept and how to exercise your rights. It sits within the applicable Cameroonian regulations on the protection of personal data.",
      sections: [
        {
          heading: "Data controller",
          paragraphs: [
            "The data controller is the site publisher, whose identity is given in the {mentions}.",
            "For any question about your data: {email}.",
          ],
        },
        {
          heading: "Data we collect",
          paragraphs: [
            "Novaskul only collects personal data through the demo request form. When you submit it, the following information is recorded:",
          ],
          items: [
            "your full name and your role (founder, principal, vice-principal, bursar or other)",
            "your school’s name, city and type (primary, secondary or higher education)",
            "the number of students, as a range, and the spaces you are interested in",
            "your phone number",
            "your email address and your message, if you choose to provide them",
            "if you came from the pricing calculator, the settings of your simulation (number of students, spaces, period)",
            "the language of the site and the page you sent the request from",
            "the date of the request and a record of your consent",
            "a hashed fingerprint of your IP address, used against abusive submissions: your IP address itself is never stored in clear in our database",
          ],
        },
        {
          heading: "Why we use it",
          paragraphs: [
            "This data is used only to handle your request: to get back to you (by phone, message or email) to introduce Novaskul and arrange the demo. The IP address fingerprint is used only to limit abusive submissions of the form.",
            "It is never sold or passed on for advertising.",
          ],
        },
        {
          heading: "Legal basis",
          paragraphs: [
            "Processing is based on your consent, which you give by ticking the box provided before submitting the form. You can withdraw it at any time by writing to {email}.",
          ],
        },
        {
          heading: "Retention",
          paragraphs: [
            "Your request is automatically deleted 12 months after it is sent, unless it leads to a subscription.",
            "To process it, a copy of your request is sent by email to the Novaskul team; this copy is deleted within the same period.",
            "If you become a customer, this information is kept with your school’s file for the duration of the business relationship (see the {terms}).",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "You can ask at any time for access to your data, for its correction or erasure, and withdraw your consent, by writing to {email}. We reply as soon as possible.",
            "You can also lodge a complaint with the authority responsible for personal data protection.",
          ],
        },
        {
          heading: "Service providers",
          paragraphs: [
            "To run the site and handle requests, Novaskul relies on the following providers, which act on its behalf and may process data outside Cameroon:",
          ],
          items: [
            "Google Cloud (Firebase): hosting of the site, running of the form and storage of demo requests",
            "Resend: sending of the email that notifies us of your request",
            "Cloudflare: audience measurement for the site (Cloudflare Web Analytics), without cookies",
          ],
        },
        {
          heading: "WhatsApp messaging",
          paragraphs: [
            "If you write to us with the WhatsApp button, your message is handled by WhatsApp under its own terms, outside this site.",
          ],
        },
        {
          heading: "Cookies",
          paragraphs: [
            "This site does not use any cookies, so it shows no consent banner. Cloudflare’s audience measurement works without cookies.",
          ],
        },
      ],
    } satisfies LegalContent,
    cgv: {
      // À VALIDER : relecture juridique avant mise en ligne
      // À VALIDER : TVA et régime fiscal applicable aux prix
      seoTitle: "Terms of sale — Novaskul",
      seoDescription:
        "Novaskul terms of sale: subscription by tier and by space, one-quarter or one-year term, manual renewal, prices in FCFA.",
      title: "Terms of sale",
      intro:
        "These terms describe how a school subscribes to Novaskul and what the subscription includes.",
      sections: [
        {
          heading: "Purpose",
          paragraphs: [
            "These general terms of sale (the “Terms”) apply to any subscription to Novaskul, an online school management software, taken out by an educational institution (the “Customer”) with the site publisher, identified in the {mentions} (the “Publisher”).",
          ],
        },
        {
          heading: "The service",
          paragraphs: [
            "Novaskul consists of a core (enrolment, classes and subjects, teacher accounts and assignments), always included, and three spaces that can be switched on separately or together: Academics, Finance and Insights.",
            "Features marked “Coming soon” are not yet available and are not part of the subscription until they are released.",
          ],
        },
        {
          heading: "Subscription by tier and by space",
          paragraphs: [
            "The subscription is taken out per space. Its price depends on the tier matching the school’s number of students: the price grid is published on the {pricing} page.",
            "Up to 50 students, Novaskul is free, with all three spaces included. Beyond the last tier of the grid, the price is set by quote.",
            "A discount applies when all three spaces are taken together (bundle), and for annual payment. The current discounts are shown on the {pricing} page.",
          ],
        },
        {
          heading: "Term and renewal",
          paragraphs: [
            "The subscription is taken out for one quarter or one year, at the Customer’s choice.",
            "It does not renew automatically: renewal is manual and is the Customer’s responsibility. Without renewal, the subscription ends when the current period ends.",
          ],
        },
        {
          heading: "Prices and payment",
          paragraphs: [
            "All prices are in FCFA, excluding any transaction fees.",
            "The applicable price is the one in the grid in force on the date of subscription or, failing that, the one in the quote accepted by the Customer. Payment is made under the terms agreed at subscription.",
          ],
        },
        {
          heading: "Subscription and setup",
          paragraphs: [
            "After a demo, the subscription is confirmed by a written agreement accepted by the Customer (quote, email or message). The Publisher then creates the Customer’s school on Novaskul and sets it up with them: classes, subjects, teachers.",
          ],
        },
        {
          heading: "Customer data",
          paragraphs: [
            "The Customer remains responsible for the data it records in Novaskul (students, parents, staff, grades, payments) and for the accuracy of its content. The Publisher hosts and processes it on the Customer’s behalf, only to provide the service.",
            "The personal data collected on this site when a demo is requested is described on the {privacy} page.",
          ],
        },
        {
          heading: "Liability",
          paragraphs: [
            "The Publisher strives to keep the service available but cannot guarantee that it will be free of interruptions or errors. The Customer is responsible for the use of its accounts and for keeping its credentials confidential.",
          ],
        },
        {
          heading: "Governing law and disputes",
          paragraphs: [
            "These Terms are governed by Cameroonian law. In the event of a dispute, the parties first seek an amicable solution; failing that, the competent Cameroonian courts will hear the case.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["For any question about these terms: {email}."],
        },
      ],
    } satisfies LegalContent,
  },
  // Demo form and the "demo" / "thank you" pages (spec §7). `errors` holds the message of each error
  // code ({min} and {max} receive the field's limits); `fieldErrors` overrides them for one field.
  // The app is in French for now: nothing here claims otherwise.
  form: {
    seoTitle: "Book a demo — Novaskul",
    seoDescription:
      "Book a Novaskul demo: tell us about your school and we will call you back within 24 working hours. Free for up to 50 students.",
    page: {
      eyebrow: "Demo",
      title: "Book your demo",
      lead: "Tell us about your school: we call you back to introduce Novaskul and choose the right spaces with you.",
      asideTitle: "Prefer to write to us?",
      asideText: "Message us directly on WhatsApp to ask your questions about Novaskul.",
      points: [
        "We call you back within 24 working hours",
        "Free for up to 50 students, all 3 spaces included",
        "Your details are used only to handle your request",
      ],
    },
    ariaLabel: "Demo request form",
    intro: "All fields are required, except those marked “optional”.",
    optional: "optional",
    fallback:
      "The form will appear in a moment. If it does not, message us on WhatsApp or email {email}.",
    fields: {
      fullName: "Full name",
      role: "Role",
      rolePlaceholder: "Choose a role",
      schoolName: "School name",
      city: "City",
      schoolType: "School type",
      schoolTypePlaceholder: "Choose a type",
      studentRange: "Number of students",
      studentRangePlaceholder: "Choose a range",
      interests: "Spaces you are interested in",
      phone: "Phone",
      phoneHint: "E.g. 6 99 12 34 56 or +237 6 99 12 34 56",
      email: "Email",
      message: "Message",
      consent: "I agree to be contacted",
      consentHint: "Your details are used only to handle your request.",
      privacyLink: "Privacy policy",
      newTab: "(opens in a new tab)",
      honeypot: "Leave empty",
    },
    roles: {
      fondateur: "Founder",
      directeur: "Principal",
      censeur: "Vice-principal",
      econome: "Bursar",
      autre: "Other",
    },
    schoolTypes: {
      primaire: "Primary",
      secondaire: "Secondary",
      superieur: "Higher education",
    },
    studentRanges: {
      "0-50": "Up to 50 students",
      "51-300": "51 to 300 students",
      "301-800": "301 to 800 students",
      "801-2000": "801 to 2,000 students",
      "2000+": "More than 2,000 students",
    },
    errors: {
      required: "This field is required.",
      too_short: "Enter at least {min} characters.",
      too_long: "Enter {max} characters at most.",
      invalid: "This value is not valid.",
    },
    fieldErrors: {
      role: { required: "Choose a role." },
      schoolType: { required: "Choose a school type." },
      studentRange: { required: "Choose a range of students." },
      phone: { invalid: "Invalid phone number." },
      email: { invalid: "Invalid email address. Example: name@example.com." },
      consent: { required: "Tick this box so that we can contact you." },
    },
    submit: "Send my request",
    sending: "Sending…",
    status: {
      rateLimited: "Too many requests sent. Please try again later or message us on WhatsApp.",
      failed:
        "Your request could not be sent. What you entered is kept: try again in a moment or message us on WhatsApp.",
      rejected: "Your request could not be validated. Check the information you entered, then try again.",
    },
    whatsappSchool: "School: {school}",
    thanks: {
      seoTitle: "Thank you — Novaskul",
      seoDescription: "Your Novaskul demo request has been sent.",
      title: "Thank you, we will call you back within 24 working hours.",
      text: "Your request has been recorded. In the meantime, you can also message us on WhatsApp.",
      backHome: "Back to home",
    },
  },
  notFound: {
    title: "Page not found",
    text: "The page you are looking for does not exist or has moved.",
    backHome: "Back to home",
    otherLanguage: "Lire ce site en français",
  },
};

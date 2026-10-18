import { defaultPricing, startingPrice } from "@nova-school/pricing";
import { site } from "../config/site";
import { t } from "../i18n";
import { pathFor, type Locale } from "../i18n/routes";

/** Données structurées schema.org (spec §6), sérialisées par `Base.astro`. */

const CONTEXT = "https://schema.org";

const absolute = (path: string) => new URL(path, site.url).href;

export interface OrganizationJsonLd {
  "@context": typeof CONTEXT;
  "@type": "Organization";
  name: string;
  url: string;
  logo: string;
  email: string;
}

export interface OfferJsonLd {
  "@type": "Offer";
  name: string;
  /** Prix de départ du palier, en FCFA par trimestre (le moins cher de ses espaces). */
  price: number;
  priceCurrency: string;
  url: string;
}

export interface SoftwareApplicationJsonLd {
  "@context": typeof CONTEXT;
  "@type": "SoftwareApplication";
  name: string;
  description: string;
  url: string;
  applicationCategory: string;
  operatingSystem: string;
  offers: OfferJsonLd[];
}

export interface FaqPageJsonLd {
  "@context": typeof CONTEXT;
  "@type": "FAQPage";
  mainEntity: {
    "@type": "Question";
    name: string;
    acceptedAnswer: { "@type": "Answer"; text: string };
  }[];
}

/** Éditeur du site, présent sur toutes les pages (injecté par `Base.astro`). */
export function organizationJsonLd(): OrganizationJsonLd {
  return {
    "@context": CONTEXT,
    "@type": "Organization",
    name: site.name,
    url: site.url,
    logo: absolute("/apple-touch-icon.png"),
    email: site.contactEmail,
  };
}

/**
 * Application et ses offres, générées depuis `@nova-school/pricing` : une offre par palier qui a
 * un prix (découverte à 0, puis le prix de départ de chaque palier payant) ; le palier sur devis
 * n'en a pas.
 */
export function softwareApplicationJsonLd(locale: Locale): SoftwareApplicationJsonLd {
  const dict = t(locale);
  const pricingUrl = absolute(pathFor("tarifs", locale));

  const offers = defaultPricing.tiers.flatMap((tier): OfferJsonLd[] => {
    const price = startingPrice(tier);
    if (price === null || tier.id === "sur_devis") return [];
    return [
      {
        "@type": "Offer",
        name: `${site.name} ${dict.home.pricing.tiers[tier.id].name}`,
        price,
        priceCurrency: defaultPricing.currency,
        url: pricingUrl,
      },
    ];
  });

  return {
    "@context": CONTEXT,
    "@type": "SoftwareApplication",
    name: site.name,
    description: dict.meta.defaultDescription,
    url: absolute(pathFor("home", locale)),
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    offers,
  };
}

/** Questions et réponses de la FAQ (accueil). */
export function faqJsonLd(items: { q: string; a: string }[]): FaqPageJsonLd {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

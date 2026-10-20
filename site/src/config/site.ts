import type { Locale } from "../i18n/routes";

/** Témoignage réel d'une école, avec son accord écrit (spec §5) — liste vide tant qu'il n'y en a pas. */
export interface Testimonial {
  name: string;
  role: string;
  school: string;
  quote: Record<Locale, string>;
}

// `import.meta.env` est remplacé au build ; les variables `PUBLIC_*` sont exposées au navigateur.
const env = import.meta.env;

export const site = {
  name: "Novaskul",
  url: "https://novaskul.com",
  whatsappNumber: "237000000000", // À REMPLACER
  contactEmail: "contact@novaskul.com",
  // Application école, servie sur le même domaine que le site (Hosting, dossier `app/`).
  appUrl: "/app/connexion",
  /** Inscription en ligne, gratuite jusqu'à 50 élèves (palier Découverte). */
  signupUrl: "/app/inscription",
  testimonials: [] as Testimonial[],
  mobileMoneyLive: false, // À VALIDER : passer à true quand le paiement Freemopay est en ligne
  /** Point d'entrée de `submitDemoRequest` : émulateur en dev, fonction déployée en production. */
  leadEndpoint: ((env.PUBLIC_LEAD_ENDPOINT as string | undefined) ||
    (env.DEV
      ? "http://127.0.0.1:5001/nova-aura/europe-west1/submitDemoRequest"
      : "https://europe-west1-nova-aura.cloudfunctions.net/submitDemoRequest")) as string,
  /** Token Cloudflare Web Analytics ; vide : le script n'est pas injecté. */
  cloudflareToken: (env.PUBLIC_CF_ANALYTICS_TOKEN as string | undefined) ?? "",
};

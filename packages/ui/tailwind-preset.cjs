/**
 * Design tokens partagés entre `admin-school/` et `super-admin/` (section 12 de
 * FRONTEND-UX-RESPONSIVE-GUIDE.md) : deux apps séparées, un seul système visuel.
 * Chaque app importe ce preset dans son propre tailwind.config.ts — ne pas dupliquer
 * les valeurs directement dans les configs des apps, modifier ici uniquement.
 */
module.exports = {
  theme: {
    // Points de rupture = ceux de la fiche UX section 3 (mobile <640, tablette 640-1024,
    // desktop >1024) ; ce sont déjà les valeurs par défaut de Tailwind (sm/md/lg), listées
    // ici explicitement pour documenter l'intention plutôt que pour les changer.
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
    },
    extend: {
      colors: {
        // Neutre : base blancs/gris (section 12).
        neutral: {
          0: "#ffffff",
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e2e8f0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
          950: "#020617",
        },
        // Identité "Nova" : violet cosmique en primaire (actions principales, liens, focus) +
        // turquoise "aurore" en second accent (section 12). Les deux se marient en dégradé pour
        // les moments de marque forts (portail/sidebar, écran de connexion, bannières d'accueil)
        // sans jamais remplacer les couleurs sémantiques ci-dessous.
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#312e81",
          950: "#1e1b4b",
        },
        // Second accent "aurore" — dégradés de marque, mises en avant, icônes de statistiques.
        // Jamais utilisé pour un statut (réservé aux couleurs sémantiques ci-dessous).
        accent: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          300: "#5eead4",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#115e59",
          900: "#134e4a",
        },
        // Gamme de marque Novaskul (spec vitrine §3) : utilisée par le site vitrine ; les apps
        // gardent `brand` (indigo). Valeurs identiques à `src/brand/colors.ts`.
        jade: {
          25: "#F6FEF9",
          50: "#ECFDF3",
          100: "#D1FADF",
          200: "#A6F4C5",
          300: "#6CE9A6",
          400: "#32D583",
          500: "#12B76A",
          600: "#039855",
          700: "#027A48",
          800: "#05603A",
          900: "#054F31",
        },
        // Étoile du logo Novaskul : purement décorative, jamais porteuse d'information.
        star: {
          DEFAULT: "#F5B700",
        },
        // Couleurs sémantiques — réservées strictement au statut (succès/alerte/erreur/info),
        // jamais utilisées par pur effet décoratif (section 12/13).
        success: {
          50: "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
        warning: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
        danger: {
          50: "#fef2f2",
          100: "#fee2e2",
          200: "#fecaca",
          500: "#ef4444",
          600: "#dc2626",
          700: "#b91c1c",
        },
        info: {
          50: "#f0f9ff",
          100: "#e0f2fe",
          200: "#bae6fd",
          500: "#0ea5e9",
          600: "#0284c7",
          700: "#0369a1",
        },
      },
      fontFamily: {
        // Une seule famille de caractères (section 12), avec fallback système complet.
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      fontSize: {
        // Échelle claire : légende / texte courant / titre / affichage (section 12).
        caption: ["0.75rem", { lineHeight: "1rem" }],
        body: ["0.9375rem", { lineHeight: "1.5rem" }],
        title: ["1.25rem", { lineHeight: "1.75rem", fontWeight: "600" }],
        "title-lg": ["1.5rem", { lineHeight: "2rem", fontWeight: "600" }],
        display: ["1.875rem", { lineHeight: "2.25rem", fontWeight: "700" }],
      },
      // Échelle d'espacement base 4px (4/8/12/16/24/32/48, section 12) = déjà l'échelle par
      // défaut de Tailwind (1=4px…12=48px) ; alias nommés ajoutés pour lisibilité dans le code.
      spacing: {
        xs: "0.25rem",
        sm: "0.5rem",
        md: "0.75rem",
        lg: "1rem",
        xl: "1.5rem",
        "2xl": "2rem",
        "3xl": "3rem",
      },
      borderRadius: {
        sm: "0.375rem",
        DEFAULT: "0.5rem",
        lg: "0.75rem",
        xl: "1rem",
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgb(15 23 42 / 0.05)",
        DEFAULT: "0 1px 3px 0 rgb(15 23 42 / 0.08), 0 1px 2px -1px rgb(15 23 42 / 0.06)",
        md: "0 4px 8px -2px rgb(15 23 42 / 0.08), 0 2px 4px -2px rgb(15 23 42 / 0.06)",
        lg: "0 12px 24px -6px rgb(15 23 42 / 0.12), 0 4px 8px -4px rgb(15 23 42 / 0.08)",
        // Halo de marque — CTA en dégradé, carte mise en avant (section 12, usage ponctuel).
        glow: "0 8px 24px -6px rgb(79 70 229 / 0.35), 0 4px 10px -4px rgb(20 184 166 / 0.25)",
      },
      // Point de départ des durées de micro-interactions (section 11) : 150-250ms.
      transitionDuration: {
        DEFAULT: "180ms",
      },
      minHeight: {
        touch: "44px",
      },
      minWidth: {
        touch: "44px",
      },
      // `h-touch`/`w-touch` (taille fixe, pas seulement minimale) pour les boutons carrés/ronds
      // à icône seule (fermer, menu, +/-) — sans ceci ces classes n'existent pas dans l'échelle
      // Tailwind par défaut et ne génèrent aucun CSS (cible tactile alors non garantie).
      height: {
        touch: "44px",
      },
      width: {
        touch: "44px",
      },
    },
  },
  plugins: [],
};

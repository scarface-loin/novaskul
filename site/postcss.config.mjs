// `@astrojs/tailwind` ne supporte pas Astro 7 : Tailwind 3 passe par PostCSS (pris en charge par Vite).
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Servie sous /app sur le même domaine que le site vitrine (Hosting `site`, dossier app/).
export default defineConfig({
    base: "/app/",
    plugins: [react()],
    server: {
        port: 5173,
    },
});

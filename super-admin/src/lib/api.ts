import { createBackend } from "@nova-school/ui";
import { auth, functions, storage } from "./firebase";

/**
 * Backend de l'application : Firebase par défaut, ou le serveur autonome si `VITE_API_URL` est
 * renseignée au build (projet Firebase sur l'offre gratuite, voir backend/README.md).
 */
export const backend = createBackend({
  functions,
  storage,
  auth,
  apiUrl: import.meta.env.VITE_API_URL as string | undefined,
});

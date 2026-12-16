import type { Auth } from "firebase/auth";
import { httpsCallable, httpsCallableFromURL, type Functions, type HttpsCallable, type HttpsCallableOptions } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes, type FirebaseStorage } from "firebase/storage";

export interface BackendOptions {
  functions: Functions;
  storage: FirebaseStorage;
  auth: Auth;
  /**
   * Adresse du serveur autonome (`backend/functions/server.js`), par exemple
   * `https://novaskul-api.onrender.com`. Vide : Cloud Functions et Cloud Storage de Firebase.
   */
  apiUrl?: string;
}

export interface Backend {
  /** Le serveur autonome est utilisé (et non Cloud Functions). */
  standalone: boolean;
  /** `options.timeout` (ms) : attente maximale du navigateur, 70 s par défaut. */
  callable<I, O>(name: string, options?: HttpsCallableOptions): HttpsCallable<I, O>;
  /** Dépose un fichier au chemin donné (mêmes règles que `storage.rules`). */
  uploadFile(path: string, file: Blob): Promise<void>;
  /** Lien de lecture d'un fichier stocké. */
  fileUrl(path: string): Promise<string>;
}

/**
 * Point d'accès unique au backend pour les deux applications : Firebase (Cloud Functions +
 * Storage) ou serveur autonome, selon `apiUrl`. Le code des pages ne change pas d'un mode à
 * l'autre.
 */
export function createBackend({ functions, storage, auth, apiUrl }: BackendOptions): Backend {
  const base = (apiUrl ?? "").replace(/\/+$/, "");

  if (!base) {
    return {
      standalone: false,
      callable: <I, O>(name: string, options?: HttpsCallableOptions) => httpsCallable<I, O>(functions, name, options),
      uploadFile: async (path, file) => {
        await uploadBytes(ref(storage, path), file);
      },
      fileUrl: (path) => getDownloadURL(ref(storage, path)),
    };
  }

  async function authHeader(): Promise<Record<string, string>> {
    const token = await auth.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  return {
    standalone: true,
    callable: <I, O>(name: string, options?: HttpsCallableOptions) =>
      httpsCallableFromURL<I, O>(functions, `${base}/call/${encodeURIComponent(name)}`, options),
    uploadFile: async (path, file) => {
      const response = await fetch(`${base}/files/upload?path=${encodeURIComponent(path)}`, {
        method: "POST",
        headers: { ...(await authHeader()), "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!response.ok) throw new Error(`Envoi du fichier refusé (${response.status}).`);
    },
    fileUrl: async (path) => {
      const response = await fetch(`${base}/files/url?path=${encodeURIComponent(path)}`, { headers: await authHeader() });
      if (!response.ok) throw new Error(`Fichier inaccessible (${response.status}).`);
      return ((await response.json()) as { url: string }).url;
    },
  };
}

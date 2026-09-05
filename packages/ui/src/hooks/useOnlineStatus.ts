import { useSyncExternalStore } from "react";

/** Section 14 : indicateur "Hors ligne — reconnexion en cours" plutôt qu'un écran figé. */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("online", onStoreChange);
      window.addEventListener("offline", onStoreChange);
      return () => {
        window.removeEventListener("online", onStoreChange);
        window.removeEventListener("offline", onStoreChange);
      };
    },
    () => navigator.onLine,
    () => true
  );
}

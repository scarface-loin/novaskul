import { useOnlineStatus } from "../hooks/useOnlineStatus";

/**
 * Indicateur clair "Hors ligne — reconnexion en cours" plutôt qu'un écran qui semble figé,
 * pendant que Firestore sert les données depuis son cache local (section 14).
 */
export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;

  return (
    <div className="flex items-center justify-center gap-2 bg-neutral-800 px-4 py-2 text-caption text-white">
      <span className="h-2 w-2 animate-pulse rounded-full bg-warning-500 motion-reduce:animate-none" />
      Hors ligne — reconnexion en cours…
    </div>
  );
}

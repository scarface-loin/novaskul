import type { ReactNode } from "react";
import { Button } from "./Button";

export interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

/** Bannière pour une erreur transitoire (`internal`) — section 9/10 : jamais de réécriture générique. */
export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-4 py-3">
      <p className="text-body text-danger-700">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="md" onClick={onRetry} className="shrink-0">
          Réessayer
        </Button>
      )}
    </div>
  );
}

export interface FullScreenMessageProps {
  title: string;
  message: string;
  action?: ReactNode;
  icon?: ReactNode;
}

/**
 * Écran plein (pas un toast) pour les cas bloquants — `permission-denied`, établissement
 * suspendu — pas des messages qu'on ferme pour continuer comme si de rien n'était (section 9/10).
 */
export function FullScreenMessage({ title, message, action, icon }: FullScreenMessageProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      {icon && <div className="text-neutral-400">{icon}</div>}
      <p className="text-title-lg text-neutral-900">{title}</p>
      <p className="max-w-[48ch] text-body text-neutral-600">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

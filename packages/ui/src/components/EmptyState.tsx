import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

/**
 * Jamais un écran blanc ou un tableau avec juste des en-têtes (section 9/15) : une phrase
 * courte + une action principale claire.
 */
export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-neutral-300 px-6 py-12 text-center">
      {icon && <div className="text-neutral-400">{icon}</div>}
      <p className="text-title text-neutral-800">{title}</p>
      {description && <p className="max-w-[40ch] text-body text-neutral-500">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

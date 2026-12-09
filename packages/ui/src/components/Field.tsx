import { type InputHTMLAttributes, forwardRef, useId } from "react";

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

/**
 * Libellé toujours visible (jamais seulement un placeholder), erreur associée explicitement au
 * champ juste en dessous — section 6/13. Utiliser `inputMode`/`type` adaptés pour le bon clavier
 * mobile (numeric pour montants/téléphones, email, date natif).
 */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, error, hint, id, className = "", ...rest },
  ref
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="text-body font-medium text-neutral-800">
        {label}
      </label>
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={[
          "min-h-touch rounded border bg-white px-3 text-body text-neutral-900",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
          error ? "border-danger-500" : "border-neutral-300",
          className,
        ].join(" ")}
        {...rest}
      />
      {error ? (
        <p id={errorId} className="text-caption text-danger-600">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-caption text-neutral-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

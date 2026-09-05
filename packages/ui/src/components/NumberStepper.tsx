export interface NumberStepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

/**
 * Champ numérique avec boutons +/- pour les compteurs (absences, exclusions) — section 6.
 */
export function NumberStepper({ label, value, onChange, min = 0, max = 999, disabled }: NumberStepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  return (
    <div className="flex min-h-touch items-center justify-between gap-3 py-2">
      <span className="text-body text-neutral-800">{label}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Diminuer ${label}`}
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - 1))}
          className="flex h-touch w-touch items-center justify-center rounded-full border border-neutral-300 text-title text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (!Number.isNaN(n)) onChange(clamp(n));
          }}
          className="min-h-touch w-12 rounded border border-neutral-300 text-center text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <button
          type="button"
          aria-label={`Augmenter ${label}`}
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + 1))}
          className="flex h-touch w-touch items-center justify-center rounded-full border border-neutral-300 text-title text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          +
        </button>
      </div>
    </div>
  );
}

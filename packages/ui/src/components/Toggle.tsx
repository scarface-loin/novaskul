export interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/**
 * Interrupteur Oui/Non pour les champs dynamiques `champsDiscipline`/`mentionsTravail` —
 * plus rapide et sans ambiguïté au toucher qu'un menu déroulant (section 6).
 */
export function Toggle({ label, checked, onChange, disabled }: ToggleProps) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center justify-between gap-3 py-2">
      <span className="text-body text-neutral-800">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
          checked ? "bg-brand-600" : "bg-neutral-300",
          disabled ? "cursor-not-allowed opacity-50" : "",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
            checked ? "translate-x-6" : "translate-x-1",
          ].join(" ")}
        />
      </button>
    </label>
  );
}

import { ENSEIGNEMENT_LABELS, SECTION_LABELS, type Enseignement, type Section } from "../../lib/curriculum";

const SECTIONS: Section[] = ["francophone", "anglophone"];
const ENSEIGNEMENTS: Enseignement[] = ["general", "technique"];

function toggle<T>(list: T[], value: T, on: boolean): T[] {
  return on ? (list.includes(value) ? list : [...list, value]) : list.filter((v) => v !== value);
}

function CheckGroup<T extends string>({
  legend,
  hint,
  options,
  labels,
  value,
  onChange,
  error,
  idPrefix,
}: {
  legend: string;
  hint: string;
  options: T[];
  labels: Record<T, string>;
  value: T[];
  onChange: (v: T[]) => void;
  error?: string;
  idPrefix: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1" aria-describedby={error ? `${idPrefix}-error` : `${idPrefix}-hint`}>
      <legend className="text-body font-medium text-neutral-800">{legend}</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        {options.map((o) => (
          <label key={o} className="flex min-h-touch items-center gap-2 text-body text-neutral-800">
            <input
              type="checkbox"
              checked={value.includes(o)}
              onChange={(e) => onChange(toggle(value, o, e.target.checked))}
              className="h-5 w-5 accent-brand-700"
            />
            {labels[o]}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${idPrefix}-error`} className="text-caption text-danger-600">
          {error}
        </p>
      ) : (
        <p id={`${idPrefix}-hint`} className="text-caption text-neutral-500">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Profil pédagogique : sections (les deux = école bilingue) et, au secondaire, enseignements.
 * Utilisé à l'inscription et dans l'étape « Votre établissement ».
 */
export function SchoolProfileFields({
  type,
  sections,
  enseignements,
  onSections,
  onEnseignements,
  errors = {},
  idPrefix = "profil",
}: {
  type: "primaire" | "secondaire";
  sections: Section[];
  enseignements: Enseignement[];
  onSections: (v: Section[]) => void;
  onEnseignements: (v: Enseignement[]) => void;
  errors?: { sections?: string; enseignements?: string };
  idPrefix?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <CheckGroup
        legend="Sections"
        hint="Cochez les deux pour une école bilingue."
        options={SECTIONS}
        labels={SECTION_LABELS}
        value={sections}
        onChange={onSections}
        error={errors.sections}
        idPrefix={`${idPrefix}-sections`}
      />
      {type === "secondaire" && (
        <CheckGroup
          legend="Enseignement"
          hint="Cochez les deux si l'établissement a des classes générales et techniques."
          options={ENSEIGNEMENTS}
          labels={ENSEIGNEMENT_LABELS}
          value={enseignements}
          onChange={onEnseignements}
          error={errors.enseignements}
          idPrefix={`${idPrefix}-enseignements`}
        />
      )}
    </div>
  );
}

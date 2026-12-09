import { PlusIcon, TrashIcon } from "@nova-school/ui";
import { newKey, subjectErrors, type EditableSubject } from "./subjectList";

const inputClass =
  "min-h-touch w-full rounded border border-neutral-300 bg-white px-2 text-body text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50 disabled:text-neutral-500";

/**
 * Liste de matières proposée, à ajuster avant d'enregistrer : cocher/décocher, renommer, changer
 * le coefficient ou la catégorie, ajouter une matière. Les matières déjà présentes dans la classe
 * sont grisées et ne sont pas renvoyées.
 */
export function SubjectChecklist({
  items,
  onChange,
  idPrefix,
}: {
  items: EditableSubject[];
  onChange: (items: EditableSubject[]) => void;
  /** Distingue les champs quand plusieurs listes sont affichées. */
  idPrefix: string;
}) {
  const errors = subjectErrors(items);
  const update = (key: string, patch: Partial<EditableSubject>) =>
    onChange(items.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const lastCategory = items[items.length - 1]?.category ?? "";
  const checkedCount = items.filter((s) => s.checked && !s.existing).length;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-neutral-500">
        {checkedCount} matière{checkedCount > 1 ? "s" : ""} retenue{checkedCount > 1 ? "s" : ""}
      </p>
      <div className="hidden grid-cols-[auto_1fr_5rem_10rem_auto] gap-2 px-2 text-caption font-medium text-neutral-500 md:grid">
        <span className="w-5" />
        <span>Matière</span>
        <span>Coeff.</span>
        <span>Catégorie</span>
        <span className="w-touch" />
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((s, index) => {
          const error = errors[s.key];
          const label = s.name || `ligne ${index + 1}`;
          return (
            <li
              key={s.key}
              className={`rounded-lg border p-2 ${
                s.existing
                  ? "border-neutral-200 bg-neutral-50"
                  : error
                    ? "border-danger-200 bg-danger-50"
                    : s.checked
                      ? "border-neutral-200 bg-white"
                      : "border-neutral-200 bg-white opacity-60"
              }`}
            >
              <div className="grid grid-cols-[auto_1fr_5rem] items-center gap-2 md:grid-cols-[auto_1fr_5rem_10rem_auto]">
                <input
                  type="checkbox"
                  checked={s.existing ? true : s.checked}
                  disabled={s.existing}
                  onChange={(e) => update(s.key, { checked: e.target.checked })}
                  className="h-5 w-5 accent-brand-700"
                  aria-label={`Retenir ${label}`}
                />
                <input
                  id={`${idPrefix}-${s.key}-nom`}
                  value={s.name}
                  disabled={s.existing}
                  onChange={(e) => update(s.key, { name: e.target.value })}
                  placeholder="Nom de la matière"
                  aria-label={`Nom, ${label}`}
                  className={inputClass}
                />
                <input
                  value={s.coefficient}
                  disabled={s.existing}
                  inputMode="decimal"
                  onChange={(e) => update(s.key, { coefficient: e.target.value })}
                  aria-label={`Coefficient, ${label}`}
                  className={`${inputClass} text-center`}
                />
                <input
                  value={s.category}
                  disabled={s.existing}
                  onChange={(e) => update(s.key, { category: e.target.value })}
                  placeholder="Catégorie"
                  aria-label={`Catégorie, ${label}`}
                  className={`${inputClass} col-span-2 col-start-2 md:col-span-1 md:col-start-auto`}
                />
                {s.existing ? (
                  <span className="col-span-3 text-caption text-neutral-500 md:col-span-1 md:w-touch">Déjà présente</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChange(items.filter((x) => x.key !== s.key))}
                    aria-label={`Retirer ${label}`}
                    className="flex h-touch w-touch items-center justify-center justify-self-end rounded text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              {error && <p className="mt-1 pl-7 text-caption text-danger-600">{error}</p>}
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => {
          const key = newKey();
          onChange([...items, { key, checked: true, name: "", coefficient: "1", category: lastCategory }]);
          // Le nouveau champ prend le focus pour enchaîner la saisie.
          setTimeout(() => document.getElementById(`${idPrefix}-${key}-nom`)?.focus(), 0);
        }}
        className="flex min-h-touch items-center gap-2 self-start rounded px-2 text-body font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
      >
        <PlusIcon className="h-4 w-4" />
        Ajouter une matière
      </button>
    </div>
  );
}

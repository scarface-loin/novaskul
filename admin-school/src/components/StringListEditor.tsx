import { useState } from "react";
import { Button, PlusIcon, TrashIcon } from "@nova-school/ui";

/** Éditeur générique d'une liste de chaînes (ex. `sequencesParPeriode`, `champsDiscipline`,
 * section 8 de FRONTEND-INTEGRATION-GUIDE.md) : saisie libre, ajout/suppression de tags. */
export function StringListEditor({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add() {
    const v = draft.trim();
    if (!v || value.includes(v)) return;
    onChange([...value, v]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-body font-medium text-neutral-800">{label}</p>
      {hint && <p className="text-caption text-neutral-500">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {value.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 py-1 pl-3 pr-1 text-caption text-neutral-700">
            {v}
            <button
              type="button"
              aria-label={`Retirer ${v}`}
              onClick={() => onChange(value.filter((x) => x !== v))}
              className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-200 hover:text-danger-600"
            >
              <TrashIcon className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        {value.length === 0 && <p className="text-caption text-neutral-400">Aucune valeur.</p>}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Ajouter une valeur…"
          className="min-h-touch flex-1 rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        />
        <Button type="button" variant="secondary" onClick={add}>
          <PlusIcon className="h-4 w-4" />
          Ajouter
        </Button>
      </div>
    </div>
  );
}

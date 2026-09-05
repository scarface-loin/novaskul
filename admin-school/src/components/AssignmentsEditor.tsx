import { useEffect, useState } from "react";
import { Button, PlusIcon, TrashIcon } from "@nova-school/ui";
import { getSubjects } from "../lib/firestore";
import type { SchoolClass, Subject } from "../lib/types";

export interface AssignmentRow {
  classId: string;
  subjectId: string;
}

/** Constructeur d'affectations classe/matière pour un enseignant (createTeacherAccount /
 * updateTeacherAssignments, section 5) — `updateTeacherAssignments` attend la liste complète, pas
 * un diff (section 11), donc ce composant manipule toujours la liste entière. */
export function AssignmentsEditor({
  schoolId,
  classes,
  value,
  onChange,
}: {
  schoolId: string;
  classes: SchoolClass[];
  value: AssignmentRow[];
  onChange: (rows: AssignmentRow[]) => void;
}) {
  const [pickerClassId, setPickerClassId] = useState("");
  const [pickerSubjects, setPickerSubjects] = useState<Subject[]>([]);
  const [pickerSubjectId, setPickerSubjectId] = useState("");
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!pickerClassId) {
      setPickerSubjects([]);
      return;
    }
    let cancelled = false;
    getSubjects(schoolId, pickerClassId).then((subjects) => {
      if (!cancelled) setPickerSubjects(subjects);
    });
    return () => {
      cancelled = true;
    };
  }, [schoolId, pickerClassId]);

  // Résout les noms des matières déjà affectées (ex. en arrivant sur l'écran d'édition).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const missing = value.filter((a) => !subjectNames[`${a.classId}_${a.subjectId}`]);
      if (missing.length === 0) return;
      const uniqueClassIds = [...new Set(missing.map((a) => a.classId))];
      const entries = await Promise.all(
        uniqueClassIds.map(async (classId) => [classId, await getSubjects(schoolId, classId)] as const)
      );
      if (cancelled) return;
      const byClass = new Map(entries);
      setSubjectNames((prev) => {
        const next = { ...prev };
        for (const a of missing) {
          const subject = byClass.get(a.classId)?.find((s) => s.id === a.subjectId);
          if (subject) next[`${a.classId}_${a.subjectId}`] = subject.name;
        }
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, value]);

  function addRow() {
    if (!pickerClassId || !pickerSubjectId) return;
    if (value.some((a) => a.classId === pickerClassId && a.subjectId === pickerSubjectId)) return;
    const subject = pickerSubjects.find((s) => s.id === pickerSubjectId);
    if (subject) {
      setSubjectNames((prev) => ({ ...prev, [`${pickerClassId}_${pickerSubjectId}`]: subject.name }));
    }
    onChange([...value, { classId: pickerClassId, subjectId: pickerSubjectId }]);
    setPickerSubjectId("");
  }

  function removeRow(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function className(classId: string) {
    return classes.find((c) => c.id === classId)?.name ?? classId;
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length === 0 && <p className="text-body text-neutral-500">Aucune affectation.</p>}
      {value.length > 0 && (
        <ul className="flex flex-col gap-2">
          {value.map((a, i) => (
            <li
              key={`${a.classId}-${a.subjectId}`}
              className="flex items-center justify-between gap-2 rounded border border-neutral-200 px-3 py-2"
            >
              <span className="text-body text-neutral-800">
                {className(a.classId)} · {subjectNames[`${a.classId}_${a.subjectId}`] ?? a.subjectId}
              </span>
              <button
                type="button"
                aria-label="Retirer cette affectation"
                onClick={() => removeRow(i)}
                className="flex h-touch w-touch items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-danger-600"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="picker-class">
            Classe
          </label>
          <select
            id="picker-class"
            value={pickerClassId}
            onChange={(e) => {
              setPickerClassId(e.target.value);
              setPickerSubjectId("");
            }}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="">Choisir…</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="picker-subject">
            Matière
          </label>
          <select
            id="picker-subject"
            value={pickerSubjectId}
            disabled={!pickerClassId}
            onChange={(e) => setPickerSubjectId(e.target.value)}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:bg-neutral-50"
          >
            <option value="">Choisir…</option>
            {pickerSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="button" variant="secondary" disabled={!pickerSubjectId} onClick={addRow}>
          <PlusIcon className="h-4 w-4" />
          Ajouter
        </Button>
      </div>
    </div>
  );
}

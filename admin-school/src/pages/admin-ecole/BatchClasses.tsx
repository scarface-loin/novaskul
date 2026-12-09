import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  ChevronDownIcon,
  ErrorBanner,
  NumberStepper,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { useSchool } from "../../lib/school";
import { listenClasses } from "../../lib/firestore";
import { createClassesBatch, type BatchClassInput } from "../../lib/callables";
import {
  defaultSubjects,
  divisionNames,
  levelsForSchool,
  needsProfile,
  normalizeName,
  type Level,
} from "../../lib/curriculum";
import { SubjectChecklist } from "../../components/curriculum/SubjectChecklist";
import { SchoolProfileStep } from "../../components/curriculum/SchoolProfileStep";
import { checkedSubjects, subjectErrors, toEditable, type EditableSubject } from "../../components/curriculum/subjectList";
import { MAX_WRITES, conflictingNames, countWrites } from "../../components/curriculum/batchPlan";
import type { SchoolClass } from "../../lib/types";

/** Réglages d'un niveau coché, conservés quand on revient à l'étape des niveaux. */
interface LevelDraft {
  names: string[];
  tuition: string;
  subjects: EditableSubject[];
}

const inputClass =
  "min-h-touch w-full rounded border bg-white px-3 text-body text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

/** Création de plusieurs classes d'un coup, avec les matières proposées par défaut (rentrée). */
export function BatchClasses() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const school = useSchool();
  const { showToast } = useToast();

  const [existing, setExisting] = useState<SchoolClass[]>([]);
  const [step, setStep] = useState<"levels" | "adjust">("levels");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [drafts, setDrafts] = useState<Record<string, LevelDraft>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setExisting, () => {});
  }, [schoolId]);

  const groups = useMemo(() => (school ? levelsForSchool(school.type, school) : []), [school]);
  const selected: Level[] = groups.flatMap((g) => g.levels).filter((l) => (counts[l.id] ?? 0) > 0);
  const totalClasses = selected.reduce((n, l) => n + counts[l.id], 0);

  if (!school) return null;

  if (school.type === "superieur") {
    return (
      <Card>
        <p className="text-body text-neutral-600">
          Aucune liste par défaut n'est proposée pour l'enseignement supérieur.{" "}
          <Link to="/classes" className="font-medium text-brand-700 underline">
            Créer les classes une par une
          </Link>
        </p>
      </Card>
    );
  }

  if (needsProfile(school) || editingProfile) {
    return (
      <div className="flex flex-col gap-4 pb-24 lg:pb-6">
        <SchoolProfileStep school={school} onDone={editingProfile ? () => setEditingProfile(false) : undefined} />
      </div>
    );
  }

  function goAdjust() {
    // Prépare (ou met à jour) le brouillon de chaque niveau coché sans perdre les ajustements.
    const next: Record<string, LevelDraft> = {};
    for (const level of selected) {
      const count = counts[level.id];
      const previous = drafts[level.id];
      const generated = divisionNames(level, count);
      next[level.id] = {
        names: generated.map((n, i) => previous?.names[i] ?? n),
        tuition: previous?.tuition ?? "",
        subjects: previous?.subjects ?? toEditable(defaultSubjects(level.id)),
      };
    }
    setDrafts(next);
    setOpen(selected[0]?.id ?? null);
    setError(null);
    setStep("adjust");
    window.scrollTo({ top: 0 });
  }

  const allNames = selected.flatMap((l) => drafts[l.id]?.names ?? []);
  const conflicts = conflictingNames(allNames, existing.map((c) => c.name));
  const writes = countWrites(
    selected.map((l) => ({ classes: counts[l.id], subjects: checkedSubjects(drafts[l.id]?.subjects ?? []).length }))
  );
  const levelHasError = (l: Level) => {
    const d = drafts[l.id];
    if (!d) return false;
    return (
      d.names.some((n) => !n.trim() || conflicts.has(normalizeName(n))) ||
      Object.keys(subjectErrors(d.subjects)).length > 0
    );
  };
  const blocking = selected.some(levelHasError)
    ? "Corrigez les éléments signalés en rouge."
    : writes > MAX_WRITES
      ? "Trop de classes et de matières d'un coup : créez-les en plusieurs fois."
      : null;

  function updateDraft(levelId: string, patch: Partial<LevelDraft>) {
    setDrafts((d) => ({ ...d, [levelId]: { ...d[levelId], ...patch } }));
  }

  async function submit() {
    if (!schoolId || blocking) return;
    setSubmitting(true);
    setError(null);
    const classes: BatchClassInput[] = selected.flatMap((level) => {
      const d = drafts[level.id];
      const subjects = checkedSubjects(d.subjects);
      const tuition = Number(d.tuition);
      return d.names.map((name) => ({
        name: name.trim(),
        level: level.label,
        levelId: level.id,
        section: level.section,
        tuitionAmount: Number.isFinite(tuition) && tuition > 0 ? tuition : undefined,
        subjects,
      }));
    });
    try {
      const { data: { classIds } } = await createClassesBatch({ schoolId, data: { classes } });
      showToast({ message: `${classIds.length} classe${classIds.length > 1 ? "s" : ""} créée${classIds.length > 1 ? "s" : ""}.`, tone: "success" });
      navigate("/classes");
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (step === "levels") {
    return (
      <div className="flex flex-col gap-4 pb-24 lg:pb-6">
        <div>
          <p className="text-title text-neutral-900">Créer plusieurs classes</p>
          <p className="text-body text-neutral-500">
            Indiquez combien de classes vous ouvrez par niveau. Vous ajusterez ensuite les noms et les matières.
          </p>
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            className="mt-1 text-caption font-medium text-brand-700 underline"
          >
            Modifier le profil de l'établissement
          </button>
        </div>

        {groups.map((g) => (
          <Card key={`${g.section}-${g.enseignement}`}>
            <p className="text-body font-semibold text-neutral-900">{g.label}</p>
            <ul className="mt-2 divide-y divide-neutral-100">
              {g.levels.map((l) => (
                <li key={l.id}>
                  <NumberStepper
                    label={l.label}
                    value={counts[l.id] ?? 0}
                    min={0}
                    max={12}
                    onChange={(v) => setCounts((c) => ({ ...c, [l.id]: v }))}
                  />
                </li>
              ))}
            </ul>
          </Card>
        ))}

        <div className="sticky bottom-20 z-10 flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm lg:bottom-4">
          <p className="text-body text-neutral-700">
            {totalClasses === 0
              ? "Aucune classe sélectionnée"
              : `${totalClasses} classe${totalClasses > 1 ? "s" : ""} seront créées`}
          </p>
          <Button onClick={goAdjust} disabled={totalClasses === 0}>
            Continuer
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-24 lg:pb-6">
      <div>
        <p className="text-title text-neutral-900">Ajuster avant d'enregistrer</p>
        <p className="text-body text-neutral-500">
          Les matières d'un niveau valent pour toutes ses classes. Décochez, renommez ou ajoutez librement.
        </p>
      </div>

      {selected.map((level) => {
        const d = drafts[level.id];
        if (!d) return null;
        const isOpen = open === level.id;
        const hasError = levelHasError(level);
        const subjectCount = checkedSubjects(d.subjects).length;
        return (
          <Card key={level.id} className={hasError ? "border-danger-200" : undefined}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : level.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <p className="truncate text-body font-semibold text-neutral-900">{level.label}</p>
                <p className={`text-caption ${hasError ? "text-danger-600" : "text-neutral-500"}`}>
                  {d.names.join(", ")} · {subjectCount} matière{subjectCount > 1 ? "s" : ""}
                  {hasError ? " · à corriger" : ""}
                </p>
              </div>
              <ChevronDownIcon className={`h-5 w-5 shrink-0 text-neutral-400 transition ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
              <div className="mt-4 flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {d.names.map((name, i) => {
                    const conflict = name.trim() && conflicts.has(normalizeName(name));
                    const message = !name.trim() ? "Nom requis." : conflict ? "Ce nom est déjà pris." : null;
                    return (
                      <div key={i} className="flex flex-col gap-1">
                        <label className="text-body font-medium text-neutral-800" htmlFor={`${level.id}-nom-${i}`}>
                          Classe {i + 1}
                        </label>
                        <input
                          id={`${level.id}-nom-${i}`}
                          value={name}
                          onChange={(e) =>
                            updateDraft(level.id, { names: d.names.map((n, j) => (j === i ? e.target.value : n)) })
                          }
                          className={`${inputClass} ${message ? "border-danger-500" : "border-neutral-300"}`}
                        />
                        {message && <p className="text-caption text-danger-600">{message}</p>}
                      </div>
                    );
                  })}
                  <div className="flex flex-col gap-1">
                    <label className="text-body font-medium text-neutral-800" htmlFor={`${level.id}-pension`}>
                      Pension annuelle (FCFA, facultatif)
                    </label>
                    <input
                      id={`${level.id}-pension`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={d.tuition}
                      onChange={(e) => updateDraft(level.id, { tuition: e.target.value })}
                      className={`${inputClass} border-neutral-300`}
                    />
                  </div>
                </div>
                <SubjectChecklist
                  idPrefix={level.id}
                  items={d.subjects}
                  onChange={(subjects) => updateDraft(level.id, { subjects })}
                />
              </div>
            )}
          </Card>
        );
      })}

      {error && <ErrorBanner message={error} />}

      <div className="sticky bottom-20 z-10 flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
        <p className={`text-body ${blocking ? "text-danger-600" : "text-neutral-700"}`}>
          {blocking ?? `${totalClasses} classe${totalClasses > 1 ? "s" : ""} prête${totalClasses > 1 ? "s" : ""} à créer`}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setStep("levels")} disabled={submitting}>
            Retour
          </Button>
          <Button onClick={submit} loading={submitting} disabled={!!blocking}>
            Créer les classes
          </Button>
        </div>
      </div>
    </div>
  );
}


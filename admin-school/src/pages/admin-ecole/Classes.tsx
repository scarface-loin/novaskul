import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  ChevronRightIcon,
  EmptyState,
  ErrorBanner,
  Field,
  FloatingActionButton,
  GridIcon,
  PlusIcon,
  SkeletonList,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenClasses, listenTeachers } from "../../lib/firestore";
import { createClass } from "../../lib/callables";
import type { SchoolClass, Teacher } from "../../lib/types";
import { useSchool } from "../../lib/school";
import { defaultSubjects, getLevel, levelsForSchool, needsProfile } from "../../lib/curriculum";
import { SubjectChecklist } from "../../components/curriculum/SubjectChecklist";
import { checkedSubjects, subjectErrors, toEditable, type EditableSubject } from "../../components/curriculum/subjectList";

const OTHER_LEVEL = "__autre__";

/** Liste des classes (configureClassSubjects, section 5) : lecture directe, création via Cloud Function. */
export function Classes() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const school = useSchool();
  const { showToast } = useToast();
  const levelGroups = useMemo(() => (school ? levelsForSchool(school.type, school) : []), [school]);
  const canBatch = !!school && school.type !== "superieur";

  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  /** Niveau du catalogue choisi ("" : aucun, OTHER_LEVEL : saisie libre). */
  const [levelId, setLevelId] = useState("");
  const [subjects, setSubjects] = useState<EditableSubject[]>([]);
  const [classTeacherUid, setClassTeacherUid] = useState("");
  const [tuitionAmount, setTuitionAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, (err) => setError(err.message));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenTeachers(schoolId, setTeachers, () => {});
  }, [schoolId]);

  function chooseLevel(id: string) {
    const previous = getLevel(levelId);
    const next = getLevel(id);
    setLevelId(id);
    setLevel(next ? next.label : "");
    // Le nom suit le niveau tant qu'il n'a pas été personnalisé.
    if (next && (!name.trim() || name === previous?.label)) setName(next.label);
    setSubjects(next ? toEditable(defaultSubjects(next.id)) : []);
  }

  function resetForm() {
    setName("");
    setLevel("");
    setLevelId("");
    setSubjects([]);
    setClassTeacherUid("");
    setTuitionAmount("");
  }

  const subjectsInvalid = Object.keys(subjectErrors(subjects)).length > 0;

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || subjectsInvalid) return;
    const catalogLevel = getLevel(levelId);
    setFormError(null);
    setSubmitting(true);
    try {
      await createClass({
        schoolId,
        data: {
          name,
          level: level || undefined,
          levelId: catalogLevel?.id,
          section: catalogLevel?.section,
          subjects: subjects.length > 0 ? checkedSubjects(subjects) : undefined,
          classTeacherUid: classTeacherUid || undefined,
          tuitionAmount: tuitionAmount ? Number(tuitionAmount) : undefined,
        },
      });
      showToast({ message: "Classe créée.", tone: "success" });
      resetForm();
      setFormOpen(false);
    } catch (err) {
      setFormError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  const loading = classes === null && !error;

  return (
    <div className="flex flex-col gap-4 pb-24 lg:pb-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-title text-neutral-900">Classes</p>
          <p className="text-body text-neutral-500">Classes, matières et pension par classe.</p>
        </div>
        <div className="flex gap-2">
          {canBatch && (
            <Button size="md" onClick={() => navigate("/classes/nouvelles")}>
              <PlusIcon className="h-4 w-4" />
              Créer plusieurs classes
            </Button>
          )}
          <Button
            className="hidden lg:inline-flex"
            variant={canBatch ? "secondary" : "primary"}
            onClick={() => setFormOpen((v) => !v)}
          >
            <PlusIcon className="h-4 w-4" />
            Nouvelle classe
          </Button>
        </div>
      </div>

      {formOpen && (
        <Card>
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {levelGroups.length > 0 ? (
                <div className="flex flex-col gap-1">
                  <label className="text-body font-medium text-neutral-800" htmlFor="classLevel">
                    Niveau
                  </label>
                  <select
                    id="classLevel"
                    value={levelId}
                    onChange={(e) => chooseLevel(e.target.value)}
                    className="min-h-touch rounded border border-neutral-300 bg-white px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                  >
                    <option value="">Choisir un niveau</option>
                    {levelGroups.map((g) => (
                      <optgroup key={`${g.section}-${g.enseignement}`} label={g.label}>
                        {g.levels.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value={OTHER_LEVEL}>Autre niveau (saisie libre)</option>
                  </select>
                </div>
              ) : (
                <Field label="Niveau (optionnel)" value={level} onChange={(e) => setLevel(e.target.value)} />
              )}
              {levelId === OTHER_LEVEL && (
                <Field label="Nom du niveau" value={level} onChange={(e) => setLevel(e.target.value)} />
              )}
              <Field label="Nom de la classe" required value={name} onChange={(e) => setName(e.target.value)} />
              <div className="flex flex-col gap-1">
                <label className="text-body font-medium text-neutral-800" htmlFor="classTeacherUid">
                  Titulaire (optionnel)
                </label>
                <select
                  id="classTeacherUid"
                  value={classTeacherUid}
                  onChange={(e) => setClassTeacherUid(e.target.value)}
                  className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <option value="">—</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.authUid}>
                      {t.nom} {t.prenom}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                label="Pension annuelle (FCFA, optionnel)"
                type="number"
                inputMode="numeric"
                min={0}
                value={tuitionAmount}
                onChange={(e) => setTuitionAmount(e.target.value)}
              />
            </div>
            {school && needsProfile(school) && (
              <p className="text-caption text-neutral-500">
                Pour choisir un niveau et recevoir sa liste de matières,{" "}
                <Link to="/classes/nouvelles" className="font-medium text-brand-700 underline">
                  renseignez le profil de l'établissement
                </Link>
                .
              </p>
            )}
            {subjects.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-body font-medium text-neutral-800">Matières proposées</p>
                <SubjectChecklist idPrefix="nouvelle-classe" items={subjects} onChange={setSubjects} />
              </div>
            )}
            {formError && <p className="text-body text-danger-600">{formError}</p>}
            <div className="flex gap-2">
              <Button type="submit" loading={submitting} disabled={subjectsInvalid}>
                Créer la classe
              </Button>
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                Annuler
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading && <SkeletonList count={4} />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && classes?.length === 0 && !formOpen && (
        <EmptyState
          icon={<GridIcon className="h-10 w-10" />}
          title="Aucune classe créée"
          description={
            canBatch
              ? "Créez toutes vos classes d'un coup, avec les matières du programme camerounais déjà proposées."
              : "Créez la première classe de l'établissement."
          }
          action={
            canBatch ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => navigate("/classes/nouvelles")}>
                  <PlusIcon className="h-4 w-4" />
                  Créer plusieurs classes
                </Button>
                <Button variant="secondary" onClick={() => setFormOpen(true)}>
                  Une seule classe
                </Button>
              </div>
            ) : (
              <Button onClick={() => setFormOpen(true)}>
                <PlusIcon className="h-4 w-4" />
                Nouvelle classe
              </Button>
            )
          }
        />
      )}

      {!loading && !error && classes && classes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {classes.map((c) => (
            <li key={c.id}>
              <Card
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/classes/${c.id}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/classes/${c.id}`)}
                className="cursor-pointer transition hover:border-neutral-300 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-neutral-900">{c.name}</p>
                    <p className="text-caption text-neutral-500">
                      {c.effectif} élève{c.effectif > 1 ? "s" : ""}
                      {c.level ? ` · ${c.level}` : ""}
                    </p>
                  </div>
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-neutral-400" />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <FloatingActionButton icon={<PlusIcon />} label="Nouvelle classe" onClick={() => setFormOpen(true)} />
    </div>
  );
}

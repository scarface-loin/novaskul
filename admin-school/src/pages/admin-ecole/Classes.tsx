import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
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

/** Liste des classes (configureClassSubjects, section 5) : lecture directe, création via Cloud Function. */
export function Classes() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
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

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setFormError(null);
    setSubmitting(true);
    try {
      await createClass({
        schoolId,
        data: {
          name,
          level: level || undefined,
          classTeacherUid: classTeacherUid || undefined,
          tuitionAmount: tuitionAmount ? Number(tuitionAmount) : undefined,
        },
      });
      showToast({ message: "Classe créée.", tone: "success" });
      setName("");
      setLevel("");
      setClassTeacherUid("");
      setTuitionAmount("");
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
        <Button className="hidden lg:inline-flex" onClick={() => setFormOpen((v) => !v)}>
          <PlusIcon className="h-4 w-4" />
          Nouvelle classe
        </Button>
      </div>

      {formOpen && (
        <Card>
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nom de la classe" required value={name} onChange={(e) => setName(e.target.value)} />
              <Field label="Niveau (optionnel)" value={level} onChange={(e) => setLevel(e.target.value)} />
              <div className="flex flex-col gap-1">
                <label className="text-body font-medium text-neutral-800" htmlFor="classTeacherUid">
                  Titulaire (optionnel)
                </label>
                <select
                  id="classTeacherUid"
                  value={classTeacherUid}
                  onChange={(e) => setClassTeacherUid(e.target.value)}
                  className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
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
            {formError && <p className="text-body text-danger-600">{formError}</p>}
            <div className="flex gap-2">
              <Button type="submit" loading={submitting}>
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
          description="Créez la première classe de l'établissement."
          action={
            <Button onClick={() => setFormOpen(true)}>
              <PlusIcon className="h-4 w-4" />
              Nouvelle classe
            </Button>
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

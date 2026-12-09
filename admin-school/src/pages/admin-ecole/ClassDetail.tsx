import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Card,
  ChevronLeftIcon,
  ConfirmDialog,
  ErrorBanner,
  Field,
  PlusIcon,
  SkeletonList,
  TrashIcon,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenSubjects, listenTeachers } from "../../lib/firestore";
import {
  addSubjectsBatch,
  createSubject,
  deleteClass,
  deleteSubject,
  setClassTuition,
  updateClass,
  updateSubject,
  type SubjectInput,
} from "../../lib/callables";
import { getClass } from "../../lib/firestore";
import type { SchoolClass, Subject, Teacher, TuitionInstallment } from "../../lib/types";
import { useSchool } from "../../lib/school";
import { defaultSubjects, getLevel, levelsForSchool, markExisting, needsProfile, normalizeName } from "../../lib/curriculum";
import { SubjectChecklist } from "../../components/curriculum/SubjectChecklist";
import { checkedSubjects, subjectErrors, toEditable, type EditableSubject } from "../../components/curriculum/subjectList";

/** Détail d'une classe (configureClassSubjects, section 5) : infos, pension, matières. */
export function ClassDetail() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [cls, setCls] = useState<SchoolClass | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadClass() {
    if (!schoolId || !classId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getClass(schoolId, classId);
      setCls(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, classId]);

  useEffect(() => {
    if (!schoolId || !classId) return;
    return listenSubjects(schoolId, classId, setSubjects, () => {});
  }, [schoolId, classId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenTeachers(schoolId, setTeachers, () => {});
  }, [schoolId]);

  if (!schoolId || !classId) return null;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Link to="/classes" className="inline-flex w-fit items-center gap-1 text-body text-neutral-600 hover:text-neutral-900">
          <ChevronLeftIcon className="h-4 w-4" />
          Classes
        </Link>
        <Link
          to={`/eleves/importer?classe=${encodeURIComponent(classId)}`}
          className="inline-flex min-h-touch items-center rounded-lg border border-neutral-300 bg-white px-4 text-body font-medium text-neutral-800 hover:bg-neutral-50"
        >
          Importer une liste d'élèves
        </Link>
      </div>

      {loading && <SkeletonList count={3} />}
      {!loading && error && <ErrorBanner message={error} onRetry={loadClass} />}
      {!loading && !error && !cls && <ErrorBanner message="Classe introuvable." />}

      {!loading && cls && (
        <>
          <ClassInfoCard cls={cls} classId={classId} schoolId={schoolId} teachers={teachers} onSaved={loadClass} />
          <TuitionCard cls={cls} classId={classId} schoolId={schoolId} onSaved={loadClass} />
          <SubjectsCard
            cls={cls}
            classId={classId}
            schoolId={schoolId}
            subjects={subjects}
            teachers={teachers}
            showToast={showToast}
          />
          <DangerCard classId={classId} schoolId={schoolId} onDeleted={() => navigate("/classes")} />
        </>
      )}
    </div>
  );
}

function ClassInfoCard({
  cls,
  classId,
  schoolId,
  teachers,
  onSaved,
}: {
  cls: SchoolClass;
  classId: string;
  schoolId: string;
  teachers: Teacher[];
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [name, setName] = useState(cls.name);
  const [level, setLevel] = useState(cls.level ?? "");
  const [classTeacherUid, setClassTeacherUid] = useState(cls.classTeacherUid ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await updateClass({
        schoolId,
        classId,
        data: { name, level: level || undefined, classTeacherUid: classTeacherUid || undefined },
      });
      showToast({ message: "Classe mise à jour.", tone: "success" });
      onSaved();
    } catch (err) {
      setFormError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Informations</p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nom de la classe" required value={name} onChange={(e) => setName(e.target.value)} />
          <Field label="Niveau" value={level} onChange={(e) => setLevel(e.target.value)} />
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="classTeacherUid">
              Titulaire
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
        </div>
        {formError && <p className="text-body text-danger-600">{formError}</p>}
        <Button type="submit" loading={submitting} className="sm:w-auto">
          Enregistrer
        </Button>
      </form>
    </Card>
  );
}

function TuitionCard({
  cls,
  classId,
  schoolId,
  onSaved,
}: {
  cls: SchoolClass;
  classId: string;
  schoolId: string;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [tuitionAmount, setTuitionAmount] = useState(String(cls.tuitionAmount ?? ""));
  const [installments, setInstallments] = useState<TuitionInstallment[]>(cls.tuitionInstallments ?? []);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function addRow() {
    setInstallments((rows) => [...rows, { label: "", amount: undefined, dueDate: "" }]);
  }

  function updateRow(index: number, patch: Partial<TuitionInstallment>) {
    setInstallments((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function removeRow(index: number) {
    setInstallments((rows) => rows.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      await setClassTuition({
        schoolId,
        classId,
        tuitionAmount: Number(tuitionAmount) || 0,
        tuitionInstallments: installments
          .filter((r) => r.label)
          .map((r) => ({ label: r.label, amount: r.amount || undefined, dueDate: r.dueDate || undefined })),
      });
      showToast({ message: "Pension mise à jour.", tone: "success" });
      onSaved();
    } catch (err) {
      setFormError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Pension</p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <Field
          label="Montant annuel (FCFA)"
          type="number"
          inputMode="numeric"
          min={0}
          value={tuitionAmount}
          onChange={(e) => setTuitionAmount(e.target.value)}
          className="max-w-xs"
        />

        <div className="flex flex-col gap-2">
          <p className="text-body font-medium text-neutral-800">Tranches</p>
          {installments.length === 0 && <p className="text-caption text-neutral-500">Aucune tranche définie.</p>}
          {installments.map((row, i) => (
            <div key={i} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Field label="Libellé" value={row.label} onChange={(e) => updateRow(i, { label: e.target.value })} />
              <Field
                label="Montant (FCFA)"
                type="number"
                inputMode="numeric"
                value={row.amount ?? ""}
                onChange={(e) => updateRow(i, { amount: e.target.value ? Number(e.target.value) : undefined })}
              />
              <Field
                label="Échéance"
                type="date"
                value={row.dueDate ?? ""}
                onChange={(e) => updateRow(i, { dueDate: e.target.value })}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => removeRow(i)}
                aria-label="Supprimer cette tranche"
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={addRow} className="w-fit">
            <PlusIcon className="h-4 w-4" />
            Ajouter une tranche
          </Button>
        </div>

        {formError && <p className="text-body text-danger-600">{formError}</p>}
        <Button type="submit" loading={submitting} className="sm:w-auto">
          Enregistrer la pension
        </Button>
      </form>
    </Card>
  );
}

function SubjectsCard({
  cls,
  classId,
  schoolId,
  subjects,
  teachers,
  showToast,
}: {
  cls: SchoolClass;
  classId: string;
  schoolId: string;
  subjects: Subject[];
  teachers: Teacher[];
  showToast: ReturnType<typeof useToast>["showToast"];
}) {
  const school = useSchool();
  const [formOpen, setFormOpen] = useState(false);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteSubject({ schoolId, classId, subjectId: pendingDelete.id });
      showToast({ message: "Matière supprimée.", tone: "success" });
      setPendingDelete(null);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-title text-neutral-900">Matières</p>
        {!formOpen && !proposalOpen && (
          <div className="flex flex-wrap justify-end gap-2">
            {school && school.type !== "superieur" && (
              <Button size="md" variant="secondary" onClick={() => setProposalOpen(true)}>
                Proposer la liste par défaut
              </Button>
            )}
            <Button size="md" variant="secondary" onClick={() => setFormOpen(true)}>
              <PlusIcon className="h-4 w-4" />
              Ajouter
            </Button>
          </div>
        )}
      </div>

      {proposalOpen && (
        <DefaultSubjectsPanel
          cls={cls}
          classId={classId}
          schoolId={schoolId}
          existing={subjects}
          onDone={() => setProposalOpen(false)}
        />
      )}

      {formOpen && (
        <SubjectForm
          schoolId={schoolId}
          classId={classId}
          teachers={teachers}
          onDone={() => setFormOpen(false)}
          onCancel={() => setFormOpen(false)}
        />
      )}

      {subjects.length === 0 && !formOpen && (
        <p className="mt-3 text-body text-neutral-500">Aucune matière pour cette classe.</p>
      )}

      <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
        {subjects.map((s) =>
          editingId === s.id ? (
            <li key={s.id} className="py-3">
              <SubjectForm
                schoolId={schoolId}
                classId={classId}
                teachers={teachers}
                subject={s}
                onDone={() => setEditingId(null)}
                onCancel={() => setEditingId(null)}
              />
            </li>
          ) : (
            <li key={s.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-body font-medium text-neutral-900">{s.name}</p>
                <p className="text-caption text-neutral-500">
                  Coeff. {s.coefficient ?? "—"}
                  {s.category ? ` · ${s.category}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="md" variant="secondary" onClick={() => setEditingId(s.id)}>
                  Modifier
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  aria-label={`Supprimer ${s.name}`}
                  onClick={() => setPendingDelete(s)}
                >
                  <TrashIcon className="h-4 w-4" />
                </Button>
              </div>
            </li>
          )
        )}
      </ul>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Supprimer cette matière ?"
        message={`« ${pendingDelete?.name} » sera définitivement supprimée.`}
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </Card>
  );
}

/**
 * Liste de matières par défaut du niveau de la classe : les matières déjà présentes sont grisées,
 * seules les nouvelles cochées sont ajoutées (le serveur ignore aussi les doublons).
 */
function DefaultSubjectsPanel({
  cls,
  classId,
  schoolId,
  existing,
  onDone,
}: {
  cls: SchoolClass;
  classId: string;
  schoolId: string;
  existing: Subject[];
  onDone: () => void;
}) {
  const school = useSchool();
  const { showToast } = useToast();
  const groups = useMemo(() => (school ? levelsForSchool(school.type, school) : []), [school]);
  // Niveau de la classe : celui du catalogue, sinon un niveau du profil au libellé identique.
  const guessed = useMemo(() => {
    const known = getLevel(cls.levelId);
    if (known) return known.id;
    const key = normalizeName(cls.level ?? "");
    return groups.flatMap((g) => g.levels).find((l) => key && normalizeName(l.label) === key)?.id ?? "";
  }, [cls.levelId, cls.level, groups]);
  const [levelId, setLevelId] = useState(guessed);
  const [items, setItems] = useState<EditableSubject[]>(() => build(guessed));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function build(id: string): EditableSubject[] {
    return id ? toEditable(markExisting(existing.map((s) => s.name), defaultSubjects(id))) : [];
  }

  if (!school) return null;
  if (needsProfile(school)) {
    return (
      <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-body text-neutral-700">
        Renseignez d'abord le profil de l'établissement (sections, enseignements) depuis{" "}
        <Link to="/classes/nouvelles" className="font-medium text-brand-700 underline">
          Créer plusieurs classes
        </Link>
        .{" "}
        <button type="button" onClick={onDone} className="font-medium text-neutral-600 underline">
          Fermer
        </button>
      </div>
    );
  }

  const toAdd = checkedSubjects(items);
  const invalid = Object.keys(subjectErrors(items)).length > 0;

  async function save() {
    if (invalid || toAdd.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const { data } = await addSubjectsBatch({ schoolId, classId, data: { subjects: toAdd } });
      showToast({ message: `${data.added} matière${data.added > 1 ? "s" : ""} ajoutée${data.added > 1 ? "s" : ""}.`, tone: "success" });
      onDone();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-lg border border-neutral-200 p-3">
      <div className="flex flex-col gap-1">
        <label className="text-body font-medium text-neutral-800" htmlFor="default-subjects-level">
          Niveau de la classe
        </label>
        <select
          id="default-subjects-level"
          value={levelId}
          onChange={(e) => {
            setLevelId(e.target.value);
            setItems(build(e.target.value));
          }}
          className="min-h-touch rounded border border-neutral-300 bg-white px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <option value="">Choisir un niveau</option>
          {groups.map((g) => (
            <optgroup key={`${g.section}-${g.enseignement}`} label={g.label}>
              {g.levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {items.length > 0 && <SubjectChecklist idPrefix="liste-defaut" items={items} onChange={setItems} />}
      {error && <p className="text-body text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={save} loading={saving} disabled={invalid || toAdd.length === 0}>
          {toAdd.length === 0
            ? "Aucune matière à ajouter"
            : `Ajouter ${toAdd.length} matière${toAdd.length > 1 ? "s" : ""}`}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={saving}>
          Annuler
        </Button>
      </div>
    </div>
  );
}

function SubjectForm({
  schoolId,
  classId,
  teachers,
  subject,
  onDone,
  onCancel,
}: {
  schoolId: string;
  classId: string;
  teachers: Teacher[];
  subject?: Subject;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { showToast } = useToast();
  const [name, setName] = useState(subject?.name ?? "");
  const [coefficient, setCoefficient] = useState(String(subject?.coefficient ?? ""));
  const [category, setCategory] = useState(subject?.category ?? "");
  const [teacherUid, setTeacherUid] = useState(subject?.teacherUid ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data: SubjectInput = {
        name,
        coefficient: coefficient ? Number(coefficient) : undefined,
        category: category || undefined,
        teacherUid: teacherUid || undefined,
      };
      if (subject) {
        await updateSubject({ schoolId, classId, subjectId: subject.id, data });
        showToast({ message: "Matière mise à jour.", tone: "success" });
      } else {
        await createSubject({ schoolId, classId, data });
        showToast({ message: "Matière ajoutée.", tone: "success" });
      }
      onDone();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3 rounded border border-neutral-200 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Nom" required value={name} onChange={(e) => setName(e.target.value)} />
        <Field
          label="Coefficient"
          type="number"
          inputMode="numeric"
          min={0}
          value={coefficient}
          onChange={(e) => setCoefficient(e.target.value)}
        />
        <Field
          label="Domaine (regroupement bulletin primaire)"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="teacherUid">
            Enseignant
          </label>
          <select
            id="teacherUid"
            value={teacherUid}
            onChange={(e) => setTeacherUid(e.target.value)}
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
      </div>
      {error && <p className="text-body text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="md" loading={submitting}>
          {subject ? "Enregistrer" : "Ajouter"}
        </Button>
        <Button type="button" size="md" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function DangerCard({
  classId,
  schoolId,
  onDeleted,
}: {
  classId: string;
  schoolId: string;
  onDeleted: () => void;
}) {
  const { showToast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      await deleteClass({ schoolId, classId });
      showToast({ message: "Classe supprimée.", tone: "success" });
      onDeleted();
    } catch (err) {
      setError(classifyCallableError(err).message);
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Zone de danger</p>
      <p className="mt-1 text-body text-neutral-500">
        La suppression est refusée si des élèves inscrits sont rattachés à cette classe.
      </p>
      {error && <p className="mt-2 text-body text-danger-600">{error}</p>}
      <Button variant="danger" className="mt-4" onClick={() => setConfirmOpen(true)}>
        Supprimer la classe
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Supprimer cette classe ?"
        message="Cette action est irréversible."
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </Card>
  );
}

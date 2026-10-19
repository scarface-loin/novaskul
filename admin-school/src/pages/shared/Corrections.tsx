import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  FileTextIcon,
  PlusIcon,
  SkeletonList,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import {
  getSchool,
  getStudent,
  getSubjectName,
  getSubjects,
  getTeacher,
  listenAcademicPeriods,
  listenClasses,
  listenGradeCorrectionRequests,
  listenStudentsByClass,
} from "../../lib/firestore";
import { requestGradeCorrection, reviewGradeCorrection } from "../../lib/callables";
import { useAssignments } from "../../lib/useAssignments";
import type { AcademicPeriod, GradeCorrectionRequest, SchoolClass, Student, Subject } from "../../lib/types";

const statusBadge: Record<GradeCorrectionRequest["status"], { tone: "warning" | "success" | "danger"; label: string }> = {
  en_attente: { tone: "warning", label: "En attente" },
  approuvee: { tone: "success", label: "Approuvée" },
  rejetee: { tone: "danger", label: "Rejetée" },
};

/** Module Correction de notes (nouveau 2026-09-04, hors cahier des charges initial) — partagé
 * entre admin_ecole (voit tout, approuve/rejette) et enseignant (voit ses propres demandes,
 * lecture seule) ; les deux rôles peuvent créer une demande. */
export function Corrections() {
  const { schoolId, role } = useAuth();
  const { showToast } = useToast();
  // censeur a les mêmes droits que admin_ecole ici (périmètre pédagogique, pas de finance en jeu).
  const isReviewer = role === "admin_ecole" || role === "censeur";

  const [requests, setRequests] = useState<GradeCorrectionRequest[] | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [studentNames, setStudentNames] = useState<Record<string, string>>({});
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});
  const [requesterNames, setRequesterNames] = useState<Record<string, string>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    if (!schoolId) return;
    return listenGradeCorrectionRequests(schoolId, setRequests, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenAcademicPeriods(schoolId, setPeriods, () => {});
  }, [schoolId]);

  // Résolution paresseuse des noms (élève, matière, demandeur) — les demandes peuvent porter sur
  // n'importe quelle classe, pas seulement une classe déjà chargée ailleurs à l'écran.
  useEffect(() => {
    if (!schoolId || !requests || requests.length === 0) return;
    let cancelled = false;

    (async () => {
      const missingStudents = [...new Set(requests.map((r) => r.studentId).filter((id) => !studentNames[id]))];
      const missingSubjects = [
        ...new Set(
          requests.map((r) => `${r.classId}_${r.subjectId}`).filter((key) => !subjectNames[key])
        ),
      ];
      const missingRequesters = [...new Set(requests.map((r) => r.requestedBy).filter((id) => !requesterNames[id]))];

      const [students, subjects, requesters] = await Promise.all([
        Promise.all(missingStudents.map(async (id) => [id, await getStudent(schoolId, id)] as const)),
        Promise.all(
          missingSubjects.map(async (key) => {
            const [classId, subjectId] = key.split("_");
            return [key, await getSubjectName(schoolId, classId, subjectId)] as const;
          })
        ),
        Promise.all(missingRequesters.map(async (uid) => [uid, await getTeacher(schoolId, uid)] as const)),
      ]);
      if (cancelled) return;

      setStudentNames((prev) => {
        const next = { ...prev };
        for (const [id, s] of students) if (s) next[id] = `${s.nom} ${s.prenom}`;
        return next;
      });
      setSubjectNames((prev) => {
        const next = { ...prev };
        for (const [key, name] of subjects) if (name) next[key] = name;
        return next;
      });
      setRequesterNames((prev) => {
        const next = { ...prev };
        for (const [uid, t] of requesters) if (t) next[uid] = `${t.nom} ${t.prenom}`;
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, requests]);

  async function handleReview(request: GradeCorrectionRequest, decision: "approuvee" | "rejetee") {
    if (!schoolId) return;
    setReviewingId(request.id);
    setReviewSubmitting(true);
    try {
      await reviewGradeCorrection({ schoolId, requestId: request.id, decision });
      showToast({
        message: decision === "approuvee" ? "Correction approuvée." : "Demande rejetée.",
        tone: "success",
      });
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setReviewSubmitting(false);
      setReviewingId(null);
    }
  }

  const loading = requests === null;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-title text-neutral-900">Corrections de notes</p>
          <p className="text-body text-neutral-500">
            {isReviewer
              ? "Demandes de correction de toute l'école — à approuver ou rejeter."
              : "Vos demandes de correction de notes déjà enregistrées."}
          </p>
        </div>
        {!formOpen && (
          <Button onClick={() => setFormOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Nouvelle demande
          </Button>
        )}
      </div>

      {formOpen && schoolId && role && (
        <NewRequestForm
          schoolId={schoolId}
          role={isReviewer ? "admin_ecole" : "enseignant"}
          classes={classes}
          periods={periods}
          onDone={() => setFormOpen(false)}
          onCancel={() => setFormOpen(false)}
        />
      )}

      {loading && <SkeletonList count={4} />}

      {!loading && requests.length === 0 && !formOpen && (
        <EmptyState
          icon={<FileTextIcon className="h-10 w-10" />}
          title="Aucune demande de correction"
          description="Les demandes de correction de notes apparaîtront ici."
        />
      )}

      {!loading && requests.length > 0 && (
        <ul className="flex flex-col gap-3">
          {requests.map((r) => {
            const className = classes.find((c) => c.id === r.classId)?.name ?? r.classId;
            const periodLabel = periods.find((p) => p.id === r.periodId)?.label ?? r.periodId;
            return (
              <li key={r.id}>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-body font-semibold text-neutral-900">
                        {studentNames[r.studentId] ?? r.studentId}
                      </p>
                      <p className="text-caption text-neutral-500">
                        {className} · {subjectNames[`${r.classId}_${r.subjectId}`] ?? r.subjectId} · {periodLabel} ·{" "}
                        {r.sequenceKey}
                      </p>
                    </div>
                    <Badge tone={statusBadge[r.status].tone}>{statusBadge[r.status].label}</Badge>
                  </div>

                  <div className="mt-3 flex items-center gap-3 text-body">
                    <span className="text-neutral-500">
                      {r.currentValue != null ? r.currentValue : "absent"}
                    </span>
                    <span className="text-neutral-400">→</span>
                    <span className="font-semibold text-neutral-900">
                      {r.requestedValue != null ? r.requestedValue : "absent"}
                    </span>
                  </div>
                  <p className="mt-1 text-body text-neutral-700">{r.reason}</p>
                  {requesterNames[r.requestedBy] && (
                    <p className="mt-1 text-caption text-neutral-400">Demandé par {requesterNames[r.requestedBy]}</p>
                  )}
                  {r.reviewNote && <p className="mt-1 text-caption text-neutral-500">Note : {r.reviewNote}</p>}

                  {isReviewer && r.status === "en_attente" && (
                    <div className="mt-4 flex gap-2">
                      <Button
                        size="md"
                        loading={reviewingId === r.id && reviewSubmitting}
                        disabled={reviewSubmitting}
                        onClick={() => handleReview(r, "approuvee")}
                      >
                        Approuver
                      </Button>
                      <Button
                        size="md"
                        variant="secondary"
                        disabled={reviewSubmitting}
                        onClick={() => handleReview(r, "rejetee")}
                      >
                        Rejeter
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NewRequestForm({
  schoolId,
  role,
  classes,
  periods,
  onDone,
  onCancel,
}: {
  schoolId: string;
  role: "admin_ecole" | "enseignant";
  classes: SchoolClass[];
  periods: AcademicPeriod[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const { showToast } = useToast();
  const { rows: assignments } = useAssignments();

  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [adminSubjects, setAdminSubjects] = useState<Subject[]>([]);
  const [periodId, setPeriodId] = useState("");
  const [sequenceOptions, setSequenceOptions] = useState<string[]>([]);
  const [sequenceKey, setSequenceKey] = useState("");
  const [students, setStudents] = useState<Student[]>([]);
  const [studentId, setStudentId] = useState("");
  const [requestedValue, setRequestedValue] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSchool(schoolId).then((s) => setSequenceOptions(s?.bulletinTemplateConfig?.sequencesParPeriode ?? []));
  }, [schoolId]);

  // admin_ecole choisit librement classe puis matière ; enseignant choisit parmi ses affectations.
  useEffect(() => {
    if (role !== "admin_ecole" || !classId) {
      setAdminSubjects([]);
      return;
    }
    getSubjects(schoolId, classId).then(setAdminSubjects);
  }, [role, schoolId, classId]);

  useEffect(() => {
    if (!classId) {
      setStudents([]);
      return;
    }
    return listenStudentsByClass(schoolId, classId, setStudents, () => {});
  }, [schoolId, classId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!classId || !subjectId || !periodId || !sequenceKey || !studentId) {
      setError("Tous les champs sont requis.");
      return;
    }
    if (!reason.trim()) {
      setError("Précisez le motif de la correction.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await requestGradeCorrection({
        schoolId,
        studentId,
        subjectId,
        periodId,
        sequenceKey,
        requestedValue: requestedValue === "" ? null : Number(requestedValue),
        reason: reason.trim(),
      });
      showToast({ message: "Demande envoyée.", tone: "success" });
      onDone();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {role === "enseignant" ? (
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="assignment">
              Classe et matière
            </label>
            <select
              id="assignment"
              value={classId && subjectId ? `${classId}|${subjectId}` : ""}
              onChange={(e) => {
                const [c, s] = e.target.value.split("|");
                setClassId(c ?? "");
                setSubjectId(s ?? "");
              }}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <option value="">Choisir…</option>
              {assignments?.map((a) => (
                <option key={`${a.classId}-${a.subjectId}`} value={`${a.classId}|${a.subjectId}`}>
                  {a.className} · {a.subjectName}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-body font-medium text-neutral-800" htmlFor="req-class">
                Classe
              </label>
              <select
                id="req-class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSubjectId("");
                }}
                className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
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
              <label className="text-body font-medium text-neutral-800" htmlFor="req-subject">
                Matière
              </label>
              <select
                id="req-subject"
                value={subjectId}
                disabled={!classId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50"
              >
                <option value="">Choisir…</option>
                {adminSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="req-period">
              Période
            </label>
            <select
              id="req-period"
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <option value="">Choisir…</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="req-sequence">
              Séquence
            </label>
            <select
              id="req-sequence"
              value={sequenceKey}
              disabled={sequenceOptions.length === 0}
              onChange={(e) => setSequenceKey(e.target.value)}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50"
            >
              <option value="">Choisir…</option>
              {sequenceOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="req-student">
              Élève
            </label>
            <select
              id="req-student"
              value={studentId}
              disabled={!classId}
              onChange={(e) => setStudentId(e.target.value)}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50"
            >
              <option value="">Choisir…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom} {s.prenom}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr]">
          <Field
            label="Note correcte"
            type="number"
            inputMode="decimal"
            min={0}
            max={20}
            step="0.01"
            placeholder="Absent"
            value={requestedValue}
            onChange={(e) => setRequestedValue(e.target.value)}
            className="w-24"
            hint="Laisser vide si l'élève était en réalité absent"
          />
          <Field label="Motif" required value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>

        {error && <p className="text-body text-danger-600">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" loading={submitting}>
            Envoyer la demande
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      </form>
    </Card>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, Card, ChevronLeftIcon, ErrorBanner, Field, SkeletonList, classifyCallableError, useToast } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { getTeacher, listenClasses } from "../../lib/firestore";
import { resetTeacherPassword, updateTeacherAssignments } from "../../lib/callables";
import { AssignmentsEditor, type AssignmentRow } from "../../components/AssignmentsEditor";
import type { SchoolClass, Teacher } from "../../lib/types";

export function TeacherDetail() {
  const { teacherId } = useParams<{ teacherId: string }>();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [assignmentsSubmitting, setAssignmentsSubmitting] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function load() {
    if (!schoolId || !teacherId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getTeacher(schoolId, teacherId);
      setTeacher(data);
      setAssignments(data?.assignments ?? []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, teacherId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, () => {});
  }, [schoolId]);

  async function handleSaveAssignments() {
    if (!schoolId || !teacherId) return;
    setAssignmentsSubmitting(true);
    try {
      await updateTeacherAssignments({ schoolId, teacherId, assignments });
      showToast({ message: "Affectations mises à jour.", tone: "success" });
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setAssignmentsSubmitting(false);
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !teacherId) return;
    setPasswordError(null);
    setPasswordSubmitting(true);
    try {
      await resetTeacherPassword({ schoolId, teacherId, newPassword });
      showToast({ message: "Mot de passe réinitialisé.", tone: "success" });
      setNewPassword("");
    } catch (err) {
      setPasswordError(classifyCallableError(err).message);
    } finally {
      setPasswordSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link to="/enseignants" className="inline-flex w-fit items-center gap-1 text-body text-neutral-600 hover:text-neutral-900">
        <ChevronLeftIcon className="h-4 w-4" />
        Enseignants
      </Link>

      {loading && <SkeletonList count={3} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}
      {!loading && !error && !teacher && <ErrorBanner message="Enseignant introuvable." />}

      {!loading && teacher && schoolId && (
        <>
          <Card>
            <p className="text-title-lg text-neutral-900">
              {teacher.nom} {teacher.prenom}
            </p>
            <p className="text-body text-neutral-500">{teacher.email}</p>
            {teacher.telephone && <p className="text-body text-neutral-500">{teacher.telephone}</p>}
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Affectations</p>
            <div className="mt-4">
              <AssignmentsEditor schoolId={schoolId} classes={classes} value={assignments} onChange={setAssignments} />
            </div>
            <Button className="mt-4 sm:w-auto" loading={assignmentsSubmitting} onClick={handleSaveAssignments}>
              Enregistrer les affectations
            </Button>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Réinitialiser le mot de passe</p>
            <form onSubmit={handleResetPassword} className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Field
                  label="Nouveau mot de passe"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  hint="Minimum 8 caractères"
                  error={passwordError ?? undefined}
                />
              </div>
              <Button type="submit" loading={passwordSubmitting}>
                Réinitialiser
              </Button>
            </form>
          </Card>
        </>
      )}
    </div>
  );
}

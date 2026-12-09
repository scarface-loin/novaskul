import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  ChevronLeftIcon,
  ConfirmDialog,
  ErrorBanner,
  SkeletonList,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { getClass, getStudent } from "../../lib/firestore";
import { updateStudentStatus } from "../../lib/callables";
import { useAuth } from "../../lib/auth";
import type { SchoolClass, Student } from "../../lib/types";

const sexeLabel: Record<"M" | "F", string> = { M: "Masculin", F: "Féminin" };
const registrationMethodLabel: Record<Student["registrationMethod"], string> = {
  capture_document: "Capture de document",
  saisie_manuelle: "Saisie manuelle",
  import_liste: "Import de liste",
};

export function StudentDetail() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [student, setStudent] = useState<Student | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    if (!schoolId || !studentId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getStudent(schoolId, studentId);
      setStudent(data);
      if (data) {
        const cls: SchoolClass | null = await getClass(schoolId, data.classId);
        setClassName(cls?.name ?? null);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, studentId]);

  async function handleToggleStatus() {
    if (!schoolId || !student || !studentId) return;
    setSubmitting(true);
    try {
      const nextStatus = student.status === "inscrit" ? "desinscrit" : "inscrit";
      await updateStudentStatus({ schoolId, studentId, status: nextStatus });
      showToast({
        message: nextStatus === "desinscrit" ? "Élève désinscrit." : "Élève réinscrit.",
        tone: "success",
      });
      setConfirmOpen(false);
      await load();
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Link to="/eleves" className="inline-flex w-fit items-center gap-1 text-body text-neutral-600 hover:text-neutral-900">
        <ChevronLeftIcon className="h-4 w-4" />
        Élèves
      </Link>

      {loading && <SkeletonList count={2} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}
      {!loading && !error && !student && <ErrorBanner message="Élève introuvable." />}

      {!loading && student && (
        <>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-title-lg text-neutral-900">
                  {student.nom} {student.prenom}
                </p>
                <p className="text-body text-neutral-500">{student.matricule}</p>
              </div>
              <Badge tone={student.status === "inscrit" ? "success" : "neutral"}>
                {student.status === "inscrit" ? "Inscrit" : "Désinscrit"}
              </Badge>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-caption text-neutral-500">Classe</dt>
                <dd className="text-body text-neutral-900">{className ?? student.classId}</dd>
              </div>
              {student.sexe && (
                <div>
                  <dt className="text-caption text-neutral-500">Sexe</dt>
                  <dd className="text-body text-neutral-900">{sexeLabel[student.sexe]}</dd>
                </div>
              )}
              {student.dateNaissance && (
                <div>
                  <dt className="text-caption text-neutral-500">Date de naissance</dt>
                  <dd className="text-body text-neutral-900">{student.dateNaissance}</dd>
                </div>
              )}
              {student.lieuNaissance && (
                <div>
                  <dt className="text-caption text-neutral-500">Lieu de naissance</dt>
                  <dd className="text-body text-neutral-900">{student.lieuNaissance}</dd>
                </div>
              )}
              <div>
                <dt className="text-caption text-neutral-500">Redoublant</dt>
                <dd className="text-body text-neutral-900">{student.isRepeater ? "Oui" : "Non"}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Inscription</dt>
                <dd className="text-body text-neutral-900">{registrationMethodLabel[student.registrationMethod]}</dd>
              </div>
            </dl>

            {student.parent && (
              <div className="mt-4 border-t border-neutral-100 pt-4">
                <p className="text-caption text-neutral-500">Parent</p>
                <p className="text-body text-neutral-900">
                  {student.parent.nom} · {student.parent.telephone}
                  {student.parent.email ? ` · ${student.parent.email}` : ""}
                </p>
              </div>
            )}
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Scolarité</p>
            <dl className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-caption text-neutral-500">Payé</dt>
                <dd className="text-body text-success-700">{student.totalPaid.toLocaleString("fr-FR")} FCFA</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Solde dû</dt>
                <dd className="text-body font-semibold text-danger-600">{student.balanceDue.toLocaleString("fr-FR")} FCFA</dd>
              </div>
            </dl>
            <Button variant="secondary" className="mt-4" onClick={() => navigate(`/paiements/${student.id}`)}>
              Voir les paiements
            </Button>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Statut</p>
            <p className="mt-1 text-body text-neutral-500">
              {student.status === "inscrit"
                ? "Désinscrire retire l'élève des listes actives sans supprimer son historique."
                : "Réinscrire remet l'élève parmi les élèves actifs de sa classe."}
            </p>
            <Button
              variant={student.status === "inscrit" ? "danger" : "primary"}
              className="mt-4"
              onClick={() => setConfirmOpen(true)}
            >
              {student.status === "inscrit" ? "Désinscrire" : "Réinscrire"}
            </Button>
          </Card>

          <ConfirmDialog
            open={confirmOpen}
            title={student.status === "inscrit" ? "Désinscrire cet élève ?" : "Réinscrire cet élève ?"}
            message={
              student.status === "inscrit"
                ? `${student.nom} ${student.prenom} ne sera plus listé parmi les élèves actifs.`
                : `${student.nom} ${student.prenom} redeviendra un élève actif de sa classe.`
            }
            danger={student.status === "inscrit"}
            loading={submitting}
            onConfirm={handleToggleStatus}
            onCancel={() => setConfirmOpen(false)}
          />
        </>
      )}
    </div>
  );
}

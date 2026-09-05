import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ref, uploadBytes } from "firebase/storage";
import {
  Badge,
  Button,
  Card,
  ChevronLeftIcon,
  ConfirmDialog,
  ErrorBanner,
  Field,
  ImageIcon,
  SkeletonList,
  classifyCallableError,
} from "@nova-school/ui";
import {
  listSchools,
  setSchoolAdminPassword,
  setSchoolLogo,
  toggleSchoolStatus,
  updateSchoolQuota,
  type SchoolListItem,
} from "../lib/callables";
import { getSchoolLogo } from "../lib/firestore";
import { storage } from "../lib/firebase";
import { useToast } from "@nova-school/ui";

export function SchoolDetail() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const { showToast } = useToast();
  const [school, setSchool] = useState<SchoolListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [maxStudents, setMaxStudents] = useState("");
  const [quotaSubmitting, setQuotaSubmitting] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  async function load() {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      // listSchools() reste la seule source pour ce résumé agrégé (quotaUsagePercent, totals) ;
      // le logo (non exposé par cet endpoint) vient d'une lecture directe complémentaire.
      const [{ data }, logo] = await Promise.all([listSchools(), getSchoolLogo(schoolId)]);
      const found = data.schools.find((s) => s.schoolId === schoolId) ?? null;
      setSchool(found);
      setMaxStudents(found ? String(found.maxStudents) : "");
      setLogoUrl(logo.logoUrl);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  async function handleUpdateQuota(e: React.FormEvent) {
    e.preventDefault();
    if (!school) return;
    setQuotaError(null);
    setQuotaSubmitting(true);
    try {
      await updateSchoolQuota({ schoolId: school.schoolId, maxStudents: Number(maxStudents) });
      showToast({ message: "Quota mis à jour.", tone: "success" });
      await load();
    } catch (err) {
      setQuotaError(classifyCallableError(err).message);
    } finally {
      setQuotaSubmitting(false);
    }
  }

  async function handleLogoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !school) return;
    setLogoUploading(true);
    try {
      const storagePath = `schools/${school.schoolId}/logo/${Date.now()}-${file.name}`;
      await uploadBytes(ref(storage, storagePath), file);
      const { data } = await setSchoolLogo({ schoolId: school.schoolId, storagePath });
      setLogoUrl(data.logoUrl);
      showToast({ message: "Logo mis à jour.", tone: "success" });
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  async function handleToggleStatus() {
    if (!school) return;
    setStatusSubmitting(true);
    try {
      const nextStatus = school.status === "active" ? "suspendu" : "active";
      await toggleSchoolStatus({ schoolId: school.schoolId, status: nextStatus });
      showToast({ message: nextStatus === "suspendu" ? "Établissement suspendu." : "Établissement réactivé.", tone: "success" });
      setConfirmStatusOpen(false);
      await load();
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!school) return;
    setPasswordError(null);
    setPasswordSubmitting(true);
    try {
      await setSchoolAdminPassword({ schoolId: school.schoolId, newPassword });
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
      <Link to="/etablissements" className="inline-flex w-fit items-center gap-1 text-body text-neutral-600 hover:text-neutral-900">
        <ChevronLeftIcon className="h-4 w-4" />
        Établissements
      </Link>

      {loading && <SkeletonList count={2} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}
      {!loading && !error && !school && <ErrorBanner message="Établissement introuvable." />}

      {!loading && school && (
        <>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-title-lg text-neutral-900">{school.name}</p>
                <p className="text-body text-neutral-500">{school.adminEmail}</p>
              </div>
              <Badge tone={school.status === "active" ? "success" : "danger"}>
                {school.status === "active" ? "Actif" : "Suspendu"}
              </Badge>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-caption text-neutral-500">Année académique</dt>
                <dd className="text-body text-neutral-900">{school.academicYear}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Élèves</dt>
                <dd className="text-body text-neutral-900">
                  {school.currentStudentCount}/{school.maxStudents} ({school.quotaUsagePercent}%)
                </dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Créé le</dt>
                <dd className="text-body text-neutral-900">{new Date(school.createdAt).toLocaleDateString("fr-FR")}</dd>
              </div>
            </dl>

            <div className="mt-6">
              <Button
                variant={school.status === "active" ? "danger" : "primary"}
                onClick={() => setConfirmStatusOpen(true)}
              >
                {school.status === "active" ? "Suspendre l'établissement" : "Réactiver l'établissement"}
              </Button>
            </div>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Quota d'élèves</p>
            <form onSubmit={handleUpdateQuota} className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Field
                  label="Nombre maximum d'élèves"
                  type="number"
                  inputMode="numeric"
                  required
                  min={school.currentStudentCount}
                  value={maxStudents}
                  onChange={(e) => setMaxStudents(e.target.value)}
                  hint={`Actuellement ${school.currentStudentCount} élève(s) inscrit(s)`}
                  error={quotaError ?? undefined}
                />
              </div>
              <Button type="submit" loading={quotaSubmitting}>
                Mettre à jour
              </Button>
            </form>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Logo de l'établissement</p>
            <p className="mt-1 text-caption text-neutral-500">
              Utilisé sur l'en-tête des bulletins et reçus générés pour cette école.
            </p>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-neutral-200 bg-neutral-50">
                {logoUrl ? (
                  <img src={logoUrl} alt="Logo de l'établissement" className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="h-6 w-6 text-neutral-300" />
                )}
              </div>
              <label className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded border border-neutral-300 px-4 text-body font-medium text-neutral-700 hover:bg-neutral-50">
                {logoUploading ? "Envoi…" : logoUrl ? "Changer le logo" : "Téléverser un logo"}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  disabled={logoUploading}
                  onChange={handleLogoPick}
                  className="hidden"
                />
              </label>
            </div>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Réinitialiser le mot de passe admin</p>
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

      {school && (
        <ConfirmDialog
          open={confirmStatusOpen}
          title={school.status === "active" ? "Suspendre cet établissement ?" : "Réactiver cet établissement ?"}
          message={
            school.status === "active"
              ? "Les comptes de l'admin école et de tous ses enseignants seront désactivés immédiatement."
              : "Les comptes de l'admin école et de tous ses enseignants seront réactivés."
          }
          danger={school.status === "active"}
          loading={statusSubmitting}
          onConfirm={handleToggleStatus}
          onCancel={() => setConfirmStatusOpen(false)}
        />
      )}
    </div>
  );
}

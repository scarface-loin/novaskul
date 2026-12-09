import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CameraIcon,
  ClipboardCheckIcon,
  EmptyState,
  ErrorBanner,
  SkeletonList,
  classifyCallableError,
  compressImage,
  useToast,
  RepeaterBadge,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { useAssignments } from "../../lib/useAssignments";
import { backend } from "../../lib/api";
import { listenClasses, listenSchool, listenStudentsByClass } from "../../lib/firestore";
import { scanAttendanceSheet, submitAttendance, type ScanAttendanceSheetResult } from "../../lib/callables";
import type { School, Student } from "../../lib/types";

interface ClassOption {
  id: string;
  name: string;
}

type Step = "select" | "capture" | "preview" | "uploading" | "analyzing" | "roster" | "done";
type RowSource = "manuel" | "scanne" | "a-verifier" | "sans-marque";

interface Row {
  studentId: string;
  fullName: string;
  status: "present" | "absent";
  source: RowSource;
}

const sourceBadge: Record<Exclude<RowSource, "manuel">, { tone: "success" | "warning" | "neutral"; label: string }> = {
  scanne: { tone: "success", label: "Détecté" },
  "a-verifier": { tone: "warning", label: "À vérifier" },
  "sans-marque": { tone: "neutral", label: "Sans marque" },
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/** Écran surveillant général (+ censeur/proviseur en override), ou l'enseignant titulaire de sa
 * classe au primaire où le poste de SG n'existe pas (structure MINEDUB) : choix classe + date,
 * puis saisie manuelle (tout coché présent par défaut, on décoche les absents) OU photo d'une
 * fiche d'appel papier — sans QR cette fois, la classe/date sont déjà choisies ici avant la
 * photo (contrairement au scanner de notes enseignant, qui doit vérifier via QR car un
 * enseignant a plusieurs classes/matières assignées). Les deux méthodes convergent vers le même
 * écran de liste éditable avant `submitAttendance`. */
export function Appel() {
  const { schoolId, user, role } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEnseignant = role === "enseignant";
  const { rows: assignmentRows } = useAssignments();

  const [schoolType, setSchoolType] = useState<School["type"] | null>(null);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState(todayIso());
  const [students, setStudents] = useState<Student[] | null>(null);
  const repeaterIds = useMemo(
    () => new Set((students ?? []).filter((s) => s.isRepeater).map((s) => s.id)),
    [students]
  );

  const [step, setStep] = useState<Step>("select");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [scanResult, setScanResult] = useState<ScanAttendanceSheetResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenSchool(schoolId, (school) => setSchoolType(school?.type ?? null), () => {});
  }, [schoolId]);

  // L'enseignant (primaire uniquement) ne voit que sa/ses propre(s) classe(s) assignée(s) — pas
  // toutes les classes de l'établissement comme le SG/censeur/proviseur.
  useEffect(() => {
    if (isEnseignant) {
      const seen = new Set<string>();
      const own: ClassOption[] = [];
      for (const a of assignmentRows ?? []) {
        if (!seen.has(a.classId)) {
          seen.add(a.classId);
          own.push({ id: a.classId, name: a.className });
        }
      }
      setClasses(own);
      return;
    }
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, () => {});
  }, [schoolId, isEnseignant, assignmentRows]);

  useEffect(() => {
    if (!schoolId || !classId) {
      setStudents(null);
      return;
    }
    return listenStudentsByClass(schoolId, classId, setStudents, (err) => setError(err.message));
  }, [schoolId, classId]);

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setScanResult(null);
    setRows([]);
    setError(null);
    setStep("select");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function startManual() {
    if (!students) return;
    setRows(
      students.map((s) => ({ studentId: s.id, fullName: `${s.nom} ${s.prenom}`, status: "present" as const, source: "manuel" as const }))
    );
    setStep("roster");
  }

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setStep("preview");
  }

  async function handleAnalyze() {
    if (!pendingFile || !schoolId || !user || !classId) return;
    setError(null);
    try {
      setStep("uploading");
      const compressed = await compressImage(pendingFile);
      const storagePath = `schools/${schoolId}/attendanceScans/${user.uid}/${Date.now()}-${compressed.name}`;
      await backend.uploadFile(storagePath, compressed);

      setStep("analyzing");
      const { data } = await scanAttendanceSheet({
        schoolId,
        classId,
        date,
        storagePath,
        mimeType: compressed.type,
      });
      setScanResult(data);

      const byId = new Map<string, Row>();
      for (const s of data.validated) {
        byId.set(s.studentId, { studentId: s.studentId, fullName: s.fullName, status: s.value, source: "scanne" });
      }
      for (const s of data.lowConfidence) {
        byId.set(s.studentId, {
          studentId: s.studentId,
          fullName: s.fullName,
          status: s.value ?? "present",
          source: "a-verifier",
        });
      }
      for (const s of data.studentsWithoutMark) {
        byId.set(s.studentId, { studentId: s.studentId, fullName: s.fullName, status: "present", source: "sans-marque" });
      }
      // Filet de sécurité : tout élève de la classe non couvert par la réponse reste éditable.
      for (const s of students ?? []) {
        if (!byId.has(s.id)) {
          byId.set(s.id, { studentId: s.id, fullName: `${s.nom} ${s.prenom}`, status: "present", source: "manuel" });
        }
      }
      setRows((students ?? []).map((s) => byId.get(s.id)!).filter(Boolean));
      setStep("roster");
    } catch (err) {
      setError(classifyCallableError(err).message);
      setStep("preview");
    }
  }

  function toggleStatus(studentId: string) {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status: r.status === "present" ? "absent" : "present" } : r))
    );
  }

  async function handleSubmit() {
    if (!schoolId || !classId || rows.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await submitAttendance({
        schoolId,
        classId,
        date,
        entries: rows.map((r) => ({ studentId: r.studentId, status: r.status })),
        enteredVia: scanResult ? "scan" : "manuel",
        sourceImageStoragePath: scanResult?.sourceImageStoragePath,
      });
      showToast({ message: `Appel enregistré (${data.count} élève(s)).`, tone: "success" });
      setStep("done");
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  const className = classes.find((c) => c.id === classId)?.name ?? "";
  const absentCount = rows.filter((r) => r.status === "absent").length;

  // Au secondaire, l'appel revient au surveillant général (+ censeur/proviseur en override) -
  // pas à l'enseignant. schoolType === null tant que /schools/{id} n'a pas encore répondu.
  if (isEnseignant && schoolType && schoolType !== "primaire") {
    return (
      <EmptyState
        icon={<ClipboardCheckIcon className="h-10 w-10" />}
        title="Appel non disponible"
        description="Dans cet établissement, l'appel est géré par le surveillant général. Contactez l'administration si besoin."
      />
    );
  }

  if (step === "select") {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-title text-neutral-900">Appel</p>
          <p className="text-body text-neutral-500">Choisissez la classe et la date, puis la méthode de saisie.</p>
        </div>

        <Card className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-body font-medium text-neutral-800" htmlFor="appel-classe">
                Classe
              </label>
              <select
                id="appel-classe"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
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
              <label className="text-body font-medium text-neutral-800" htmlFor="appel-date">
                Date
              </label>
              <input
                id="appel-date"
                type="date"
                value={date}
                max={todayIso()}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              />
            </div>
          </div>

          {error && <ErrorBanner message={error} />}

          {classId && students === null && <SkeletonList count={2} />}

          {classId && students && students.length === 0 && (
            <EmptyState
              icon={<ClipboardCheckIcon className="h-10 w-10" />}
              title="Aucun élève inscrit"
              description="Cette classe n'a aucun élève inscrit pour le moment."
            />
          )}

          {classId && students && students.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button fullWidth onClick={startManual}>
                <ClipboardCheckIcon className="h-4 w-4" />
                Saisie manuelle
              </Button>
              <Button fullWidth variant="secondary" onClick={() => setStep("capture")}>
                <CameraIcon className="h-4 w-4" />
                Photographier la fiche
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  if (step === "capture") {
    return (
      <Card className="flex flex-col items-center gap-4 py-2xl text-center">
        <CameraIcon className="h-10 w-10 text-brand-600" />
        <div>
          <p className="text-title text-neutral-900">Photographier la fiche d'appel</p>
          <p className="mt-1 max-w-[40ch] text-body text-neutral-500">
            {className} — {date}. Cadrez toute la fiche, à plat, bien éclairée.
          </p>
        </div>
        <label className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded-lg bg-brand-700 px-5 text-body font-medium text-white hover:bg-brand-800">
          <CameraIcon className="h-4 w-4" />
          Photographier
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePick}
            className="hidden"
          />
        </label>
        <Button variant="secondary" onClick={reset}>
          Annuler
        </Button>
      </Card>
    );
  }

  if (step === "preview" && previewUrl) {
    return (
      <div className="flex flex-col gap-4">
        <img src={previewUrl} alt="Aperçu de la fiche d'appel photographiée" className="max-h-[70vh] w-full rounded-lg object-contain" />
        {error && <ErrorBanner message={error} />}
        <div className="flex gap-3">
          <Button variant="secondary" fullWidth onClick={reset}>
            Reprendre
          </Button>
          <Button fullWidth onClick={handleAnalyze}>
            Continuer
          </Button>
        </div>
      </div>
    );
  }

  if (step === "uploading" || step === "analyzing") {
    return (
      <Card className="flex flex-col items-center gap-3 py-2xl text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 motion-reduce:animate-none" />
        <p className="text-body text-neutral-700">{step === "uploading" ? "Envoi de la photo…" : "Analyse du document…"}</p>
      </Card>
    );
  }

  if (step === "roster") {
    return (
      <div className="flex flex-col gap-4 pb-24 lg:pb-6">
        <div>
          <p className="text-title text-neutral-900">Appel — {className}</p>
          <p className="text-body text-neutral-500">{date} — touchez un élève pour basculer présent/absent.</p>
        </div>

        {scanResult && (
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <Badge tone="success">Détectés</Badge>
              <p className="mt-2 text-display text-neutral-900">{scanResult.validated.length}</p>
            </Card>
            <Card>
              <Badge tone="warning">À vérifier</Badge>
              <p className="mt-2 text-display text-neutral-900">{scanResult.lowConfidence.length}</p>
            </Card>
            <Card>
              <Badge tone="neutral">Sans marque</Badge>
              <p className="mt-2 text-display text-neutral-900">{scanResult.studentsWithoutMark.length}</p>
            </Card>
          </div>
        )}

        <Card className="p-0">
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.studentId}>
                <button
                  type="button"
                  onClick={() => toggleStatus(r.studentId)}
                  className="flex w-full items-center justify-between gap-3 px-lg py-3 text-left hover:bg-neutral-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-body text-neutral-900">
                      {r.fullName}
                      <RepeaterBadge show={repeaterIds.has(r.studentId)} />
                    </p>
                    {r.source !== "manuel" && <Badge tone={sourceBadge[r.source].tone}>{sourceBadge[r.source].label}</Badge>}
                  </div>
                  <Badge tone={r.status === "present" ? "success" : "danger"}>
                    {r.status === "present" ? "Présent" : "Absent"}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {error && <ErrorBanner message={error} />}

        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-3 border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <p className="text-caption text-neutral-500 lg:hidden">{absentCount} absent(s)</p>
          <Button fullWidth loading={submitting} onClick={handleSubmit} className="lg:w-auto">
            Enregistrer l'appel ({absentCount} absent{absentCount > 1 ? "s" : ""})
          </Button>
        </div>
      </div>
    );
  }

  // done
  return (
    <Card className="mx-auto max-w-lg text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
        <ClipboardCheckIcon className="h-6 w-6" />
      </div>
      <p className="mt-4 text-title text-neutral-900">Appel enregistré</p>
      <p className="mt-1 text-body text-neutral-600">
        {className} — {date} — {absentCount} absent{absentCount > 1 ? "s" : ""}.
      </p>
      <div className="mt-6 flex justify-center">
        <Button onClick={reset}>Faire un autre appel</Button>
      </div>
    </Card>
  );
}

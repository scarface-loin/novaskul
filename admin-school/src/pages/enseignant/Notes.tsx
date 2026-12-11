import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  Field,
  PencilIcon,
  SkeletonList,
  classifyCallableError,
  downloadBase64Pdf,
  useToast,
  RepeaterBadge,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { getSchool, listenAcademicPeriods, listenGrades, listenStudentsByClass } from "../../lib/firestore";
import {
  generateEmptyGradeSheet,
  requestGradeCorrection,
  submitValidatedGrades,
  type ProcessScannedGradeSheetResult,
} from "../../lib/callables";
import { AssignmentPicker } from "../../components/AssignmentPicker";
import type { AcademicPeriod, BulletinTemplateConfig, Grade, Student } from "../../lib/types";
import { sequencesOf } from "../../lib/periods";

type RowSource = "validated" | "lowConfidence" | "missing" | "manual" | "existing";

type Absence = "non_justifiee" | "justifiee";

interface Row {
  studentId: string;
  fullName: string;
  value: string;
  /** Quand la note est vide : absence non justifiée (comptée 0) ou justifiée (non comptée). */
  absence?: Absence;
  confidence?: number;
  source: RowSource;
}

const sourceBadge: Record<Exclude<RowSource, "manual">, { tone: "success" | "warning" | "neutral"; label: string }> = {
  validated: { tone: "success", label: "Validée" },
  lowConfidence: { tone: "warning", label: "À vérifier" },
  missing: { tone: "neutral", label: "Sans note détectée" },
  existing: { tone: "neutral", label: "Déjà enregistrée" },
};

/** Écran de validation des notes (section 7.3/8) : 3 zones (validées / à vérifier / sans note)
 * quand on arrive après un scan, ou saisie manuelle directe sinon. `unresolvedRows` (4e zone) est
 * affiché à part, à titre informatif — non rattaché à un élève. */
export function Notes() {
  const [params] = useSearchParams();
  const location = useLocation();
  const classId = params.get("classId");
  const subjectId = params.get("subjectId");
  const scanResult = (location.state as { scanResult?: ProcessScannedGradeSheetResult } | null)?.scanResult ?? null;

  const { schoolId, role } = useAuth();
  const { showToast } = useToast();

  const [students, setStudents] = useState<Student[] | null>(null);
  const repeaterIds = useMemo(
    () => new Set((students ?? []).filter((s) => s.isRepeater).map((s) => s.id)),
    [students]
  );
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [config, setConfig] = useState<BulletinTemplateConfig | undefined>(undefined);
  // Pré-remplis depuis le QR de la fiche scannée quand lisible (sheetInfo.detectedFromQr, section
  // 7.3 / CHANGELOG-BACKEND.md 2026-09-02) — reste modifiable si le QR n'est pas fiable.
  const [periodId, setPeriodId] = useState(() =>
    scanResult?.sheetInfo?.detectedFromQr ? scanResult.sheetInfo.periodId : ""
  );
  const [sequenceKey, setSequenceKey] = useState(() =>
    scanResult?.sheetInfo?.detectedFromQr ? scanResult.sheetInfo.sequenceKey : ""
  );
  const [existingGrades, setExistingGrades] = useState<Grade[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [correctionFor, setCorrectionFor] = useState<string | null>(null);
  const [correctionValue, setCorrectionValue] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);

  useEffect(() => {
    if (!schoolId || !classId) return;
    return listenStudentsByClass(schoolId, classId, setStudents, (err) => setError(err.message));
  }, [schoolId, classId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenAcademicPeriods(schoolId, setPeriods, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    getSchool(schoolId).then((s) => setConfig(s?.bulletinTemplateConfig));
  }, [schoolId]);

  // Séquences de la période choisie (2 par trimestre par défaut).
  const sequenceOptions = useMemo(
    () => (periodId ? sequencesOf(periods.find((p) => p.id === periodId), config) : []),
    [periodId, periods, config]
  );

  // Hors scan : les notes déjà soumises pour cette séquence sont pré-remplies plutôt que de partir
  // d'un formulaire vide, pour ne pas risquer d'écraser des notes existantes par des valeurs nulles
  // en rouvrant l'écran (submitValidatedGrades remplace, ne fusionne pas).
  useEffect(() => {
    if (!schoolId || !classId || !subjectId || !periodId || !sequenceKey || scanResult) {
      setExistingGrades(null);
      return;
    }
    return listenGrades(schoolId, classId, subjectId, periodId, sequenceKey, setExistingGrades, () => {});
  }, [schoolId, classId, subjectId, periodId, sequenceKey, scanResult]);

  useEffect(() => {
    if (!students) return;
    if (scanResult) {
      const byId = new Map<string, Row>();
      for (const s of scanResult.validated) {
        byId.set(s.studentId, { studentId: s.studentId, fullName: s.fullName, value: String(s.value), confidence: s.confidence, source: "validated" });
      }
      for (const s of scanResult.lowConfidence) {
        byId.set(s.studentId, { studentId: s.studentId, fullName: s.fullName, value: String(s.value), confidence: s.confidence, source: "lowConfidence" });
      }
      for (const s of scanResult.studentsWithoutGrade) {
        byId.set(s.studentId, { studentId: s.studentId, fullName: s.fullName, value: "", source: "missing" });
      }
      // Filet de sécurité : tout élève de la classe non couvert par la réponse reste saisissable.
      for (const s of students) {
        if (!byId.has(s.id)) byId.set(s.id, { studentId: s.id, fullName: `${s.nom} ${s.prenom}`, value: "", source: "manual" });
      }
      setRows(students.map((s) => byId.get(s.id)!).filter(Boolean));
    } else {
      const byStudentId = new Map(existingGrades?.map((g) => [g.studentId, g]) ?? []);
      setRows(
        students.map((s) => {
          const existing = byStudentId.get(s.id);
          return {
            studentId: s.id,
            fullName: `${s.nom} ${s.prenom}`,
            value: existing?.value != null ? String(existing.value) : "",
            absence: existing?.absence ?? undefined,
            source: existing ? ("existing" as const) : ("manual" as const),
          };
        })
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, existingGrades]);

  const counts = useMemo(
    () => ({
      validated: rows.filter((r) => r.source === "validated").length,
      lowConfidence: rows.filter((r) => r.source === "lowConfidence").length,
      missing: rows.filter((r) => r.source === "missing").length,
    }),
    [rows]
  );

  function updateAbsence(studentId: string, absence: Absence) {
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, absence } : r)));
  }

  function updateValue(studentId: string, value: string) {
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, value } : r)));
  }

  function openCorrection(studentId: string, currentValue: string) {
    setCorrectionFor(studentId);
    setCorrectionValue(currentValue);
    setCorrectionReason("");
  }

  async function handleRequestCorrection() {
    if (!schoolId || !subjectId || !periodId || !sequenceKey || !correctionFor) return;
    if (!correctionReason.trim()) {
      showToast({ message: "Précisez le motif de la correction.", tone: "error" });
      return;
    }
    setCorrectionSubmitting(true);
    try {
      await requestGradeCorrection({
        schoolId,
        studentId: correctionFor,
        subjectId,
        periodId,
        sequenceKey,
        requestedValue: correctionValue === "" ? null : Number(correctionValue),
        reason: correctionReason.trim(),
      });
      showToast({ message: "Demande de correction envoyée à l'admin école.", tone: "success" });
      setCorrectionFor(null);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setCorrectionSubmitting(false);
    }
  }

  async function handleGenerateSheet() {
    if (!schoolId || !classId || !subjectId || !periodId || !sequenceKey) return;
    setSheetLoading(true);
    try {
      const { data } = await generateEmptyGradeSheet({ schoolId, classId, subjectId, periodId, sequenceKey });
      downloadBase64Pdf(data.pdfBase64, data.fileName);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setSheetLoading(false);
    }
  }

  async function handleSubmit() {
    if (!schoolId || !classId || !subjectId || !periodId || !sequenceKey) {
      setError("Choisissez une période et une séquence avant d'enregistrer.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const grades = rows.map((r) => ({
        studentId: r.studentId,
        value: r.value === "" ? null : Number(r.value),
        absence: r.value === "" ? (r.absence ?? "non_justifiee") : null,
        confidence: r.confidence,
      }));
      const { data } = await submitValidatedGrades({
        schoolId,
        classId,
        subjectId,
        periodId,
        sequenceKey,
        grades,
        sourceImageStoragePath: scanResult?.sourceImageStoragePath,
        enteredVia: scanResult ? "scan_ia" : "manuel",
      });
      showToast({ message: `${data.count} note(s) enregistrée(s).`, tone: "success" });
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!classId || !subjectId) {
    return (
      <AssignmentPicker
        basePath="/notes"
        title="Choisissez une classe et une matière"
        description="Nécessaire avant de saisir des notes."
        icon={<PencilIcon className="h-10 w-10 text-brand-600" />}
      />
    );
  }

  const loading = students === null && !error;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div>
        <p className="text-title text-neutral-900">Notes</p>
        <p className="text-body text-neutral-500">
          {scanResult ? "Validez les notes détectées, puis enregistrez." : "Saisie manuelle des notes de la classe."}
        </p>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="period">
              Période
            </label>
            <select
              id="period"
              value={periodId}
              onChange={(e) => {
                setPeriodId(e.target.value);
                setSequenceKey("");
              }}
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
            <label className="text-body font-medium text-neutral-800" htmlFor="sequence">
              Séquence
            </label>
            <select
              id="sequence"
              value={sequenceKey}
              disabled={sequenceOptions.length === 0}
              onChange={(e) => setSequenceKey(e.target.value)}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50"
            >
              <option value="">Choisir…</option>
              {sequenceOptions.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            {periodId && sequenceOptions.length === 0 && (
              <p className="text-caption text-danger-600">
                Aucune séquence configurée — à définir dans Paramètres bulletin.
              </p>
            )}
          </div>
        </div>
        <Button
          variant="secondary"
          className="mt-4"
          loading={sheetLoading}
          disabled={!periodId || !sequenceKey}
          onClick={handleGenerateSheet}
        >
          Générer une fiche vierge
        </Button>
      </Card>

      {scanResult && (
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <Badge tone="success">Validées</Badge>
            <p className="mt-2 text-display text-neutral-900">{counts.validated}</p>
          </Card>
          <Card>
            <Badge tone="warning">À vérifier</Badge>
            <p className="mt-2 text-display text-neutral-900">{counts.lowConfidence}</p>
          </Card>
          <Card>
            <Badge tone="neutral">Sans note</Badge>
            <p className="mt-2 text-display text-neutral-900">{counts.missing}</p>
          </Card>
        </div>
      )}

      {scanResult && scanResult.unresolvedRows.length > 0 && (
        <Card className="border-warning-200 bg-warning-50">
          <p className="text-body font-medium text-warning-700">
            Lignes non rattachées à un élève ({scanResult.unresolvedRows.length})
          </p>
          <p className="mt-1 text-caption text-warning-700">
            Nom ambigu ou absent — à corriger manuellement ci-dessous si vous reconnaissez l'élève, sinon ignorer.
          </p>
          <ul className="mt-2 flex flex-col gap-1">
            {scanResult.unresolvedRows.map((r, i) => (
              <li key={i} className="text-caption text-neutral-700">
                « {r.rawName} » — {r.value}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {loading && <SkeletonList count={5} />}
      {error && <ErrorBanner message={error} />}

      {!loading && rows.length > 0 && (
        <Card className="p-0">
          <ul className="flex flex-col divide-y divide-neutral-100">
            {rows.map((r) => (
              <li key={r.studentId} className="px-lg py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-body text-neutral-900">
                      {r.fullName}
                      <RepeaterBadge show={repeaterIds.has(r.studentId)} />
                    </p>
                    {r.source !== "manual" && (
                      <Badge tone={sourceBadge[r.source].tone}>{sourceBadge[r.source].label}</Badge>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {r.source === "existing" && role === "enseignant" && (
                      <button
                        type="button"
                        onClick={() => openCorrection(r.studentId, r.value)}
                        className="text-caption font-medium text-brand-700 hover:underline"
                      >
                        Demander une correction
                      </button>
                    )}
                    {r.value === "" && (
                      <select
                        aria-label={`Absence de ${r.fullName}`}
                        value={r.absence ?? "non_justifiee"}
                        onChange={(e) => updateAbsence(r.studentId, e.target.value as Absence)}
                        className="min-h-touch rounded border border-neutral-300 px-2 text-caption focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      >
                        <option value="non_justifiee">Abs. non justifiée (0)</option>
                        <option value="justifiee">Abs. justifiée</option>
                      </select>
                    )}
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={0}
                      max={20}
                      aria-label={`Note de ${r.fullName}`}
                      placeholder="Absent"
                      value={r.value}
                      onChange={(e) => updateValue(r.studentId, e.target.value)}
                      className="min-h-touch w-24 rounded border border-neutral-300 px-3 text-center text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                    />
                  </div>
                </div>

                {correctionFor === r.studentId && (
                  <div className="mt-3 flex flex-col gap-3 rounded border border-neutral-200 bg-neutral-50 p-4">
                    <p className="text-caption text-neutral-500">
                      La note actuelle ({r.value || "absent"}) ne change qu'après validation par l'admin école.
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr]">
                      <Field
                        label="Note correcte"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={20}
                        step="0.01"
                        placeholder="Absent"
                        value={correctionValue}
                        onChange={(e) => setCorrectionValue(e.target.value)}
                        className="w-24"
                      />
                      <Field
                        label="Motif"
                        required
                        value={correctionReason}
                        onChange={(e) => setCorrectionReason(e.target.value)}
                        placeholder="Ex. erreur de saisie, copie mal lue…"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button size="md" loading={correctionSubmitting} onClick={handleRequestCorrection}>
                        Envoyer la demande
                      </Button>
                      <Button size="md" variant="secondary" onClick={() => setCorrectionFor(null)}>
                        Annuler
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <Button fullWidth loading={submitting} disabled={rows.length === 0} onClick={handleSubmit} className="lg:w-auto">
          Enregistrer les notes
        </Button>
      </div>
    </div>
  );
}

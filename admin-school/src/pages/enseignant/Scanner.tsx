import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ref, uploadBytes } from "firebase/storage";
import {
  Badge,
  Button,
  Card,
  CameraIcon,
  compressImage,
  classifyCallableError,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { storage } from "../../lib/firebase";
import { processScannedGradeSheet, type ProcessScannedGradeSheetResult } from "../../lib/callables";
import { AssignmentPicker } from "../../components/AssignmentPicker";

type Phase = "capture" | "preview" | "uploading" | "analyzing" | "done" | "error";

/**
 * Capture -> aperçu plein écran -> upload -> analyse IA (section 7). Affiche un résumé des 4
 * catégories renvoyées par `processScannedGradeSheet`, puis transmet le résultat à `Notes.tsx`
 * (via `navigate` state) qui porte l'écran de validation détaillé.
 */
export function Scanner() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const classId = params.get("classId");
  const subjectId = params.get("subjectId");
  const { schoolId, user } = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("capture");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [result, setResult] = useState<ProcessScannedGradeSheetResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!classId || !subjectId) {
    return (
      <AssignmentPicker
        basePath="/scanner"
        title="Choisissez une classe et une matière"
        description="Nécessaire avant de scanner une fiche de notes."
        icon={<CameraIcon className="h-10 w-10 text-brand-600" />}
      />
    );
  }

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPhase("preview");
  }

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setResult(null);
    setError(null);
    setPhase("capture");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleContinue() {
    if (!pendingFile || !schoolId || !user || !classId || !subjectId) return;
    setError(null);
    try {
      setPhase("uploading");
      const compressed = await compressImage(pendingFile);
      const storagePath = `schools/${schoolId}/gradeSheetScans/${user.uid}/${Date.now()}-${compressed.name}`;
      await uploadBytes(ref(storage, storagePath), compressed);

      setPhase("analyzing");
      const { data } = await processScannedGradeSheet({
        schoolId,
        classId,
        subjectId,
        storagePath,
        mimeType: compressed.type,
      });
      setResult(data);
      setPhase("done");
    } catch (err) {
      setError(classifyCallableError(err).message);
      setPhase("error");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {phase === "capture" && (
        <Card className="flex flex-col items-center gap-4 py-2xl text-center">
          <CameraIcon className="h-10 w-10 text-brand-600" />
          <div>
            <p className="text-title text-neutral-900">Photographier la fiche de notes</p>
            <p className="mt-1 max-w-[40ch] text-body text-neutral-500">
              Cadrez toute la fiche, à plat, bien éclairée — la qualité de la photo conditionne la qualité de
              l'extraction.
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
        </Card>
      )}

      {phase === "preview" && previewUrl && (
        <div className="flex flex-col gap-4">
          <img src={previewUrl} alt="Aperçu de la fiche photographiée" className="max-h-[70vh] w-full rounded-lg object-contain" />
          <div className="flex gap-3">
            <Button variant="secondary" fullWidth onClick={reset}>
              Reprendre
            </Button>
            <Button fullWidth onClick={handleContinue}>
              Continuer
            </Button>
          </div>
        </div>
      )}

      {(phase === "uploading" || phase === "analyzing") && (
        <Card className="flex flex-col items-center gap-3 py-2xl text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 motion-reduce:animate-none" />
          <p className="text-body text-neutral-700">
            {phase === "uploading" ? "Envoi de la photo…" : "Analyse du document…"}
          </p>
        </Card>
      )}

      {phase === "error" && (
        <Card className="flex flex-col items-center gap-4 py-2xl text-center">
          <p className="text-body text-danger-600">{error}</p>
          <div className="flex gap-3">
            <Button variant="secondary" onClick={reset}>
              Réessayer
            </Button>
            <Button variant="secondary" onClick={reset}>
              Saisir manuellement
            </Button>
          </div>
        </Card>
      )}

      {phase === "done" && result && (
        <div className="flex flex-col gap-3">
          <Card>
            <p className="text-title text-neutral-900">Analyse terminée</p>
            <p className="mt-1 text-caption text-neutral-500">Vérifiez le résumé puis continuez vers la validation détaillée.</p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <Badge tone="success">✓ Validées</Badge>
              <p className="mt-2 text-display text-neutral-900">{result.validated.length}</p>
            </Card>
            <Card>
              <Badge tone="warning">⚠ À vérifier</Badge>
              <p className="mt-2 text-display text-neutral-900">{result.lowConfidence.length}</p>
            </Card>
            <Card>
              <Badge tone="neutral">Sans note</Badge>
              <p className="mt-2 text-display text-neutral-900">{result.studentsWithoutGrade.length}</p>
            </Card>
            <Card>
              <Badge tone="info">Non rattachées</Badge>
              <p className="mt-2 text-display text-neutral-900">{result.unresolvedRows.length}</p>
            </Card>
          </div>
          <Button
            onClick={() => navigate(`/notes?classId=${classId}&subjectId=${subjectId}`, { state: { scanResult: result } })}
          >
            Continuer vers la validation
          </Button>
          <Button variant="secondary" onClick={reset}>
            Scanner une autre fiche
          </Button>
        </div>
      )}
    </div>
  );
}

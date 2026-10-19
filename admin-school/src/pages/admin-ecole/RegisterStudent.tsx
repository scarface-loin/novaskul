import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ref, uploadBytes } from "firebase/storage";
import {
  Button,
  Card,
  CameraIcon,
  CheckIcon,
  Field,
  Toggle,
  classifyCallableError,
  compressImage,
  downloadBase64Pdf,
  previewBase64Pdf,
  shareBase64Pdf,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { storage } from "../../lib/firebase";
import { generatePendingStudentId, listenClasses } from "../../lib/firestore";
import {
  extractRegistrationDocument,
  generateRegistrationReceipt,
  registerStudent,
  type ExtractedRegistrationData,
} from "../../lib/callables";
import type { SchoolClass } from "../../lib/types";

type Mode = "manuelle" | "capture";
type CapturePhase = "idle" | "preview" | "uploading" | "analyzing" | "error";

/** Inscription d'un élève — deux parcours (section 7.1) : saisie manuelle directe, ou capture de
 * l'acte de naissance avec extraction assistée par IA (extractRegistrationDocument) suivie d'un
 * écran de vérification/correction avant l'appel définitif à registerStudent. */
export function RegisterStudent() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [form, setForm] = useState({
    nom: "",
    prenom: "",
    dateNaissance: "",
    lieuNaissance: "",
    sexe: "" as "" | "M" | "F",
    classId: "",
    isRepeater: false,
    parentNom: "",
    parentTelephone: "",
    parentEmail: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ studentId: string; matricule: string } | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);

  const [mode, setMode] = useState<Mode>("manuelle");
  const [capturePhase, setCapturePhase] = useState<CapturePhase>("idle");
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingStudentId, setPendingStudentId] = useState<string | null>(null);
  const [documentStoragePath, setDocumentStoragePath] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedRegistrationData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(
      schoolId,
      (data) => setClasses(data),
      () => {}
    );
  }, [schoolId]);

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function resetCapture() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setCaptureError(null);
    setCapturePhase("idle");
    setPendingStudentId(null);
    setDocumentStoragePath(null);
    setExtracted(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handlePickDocument(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setCapturePhase("preview");
  }

  async function handleAnalyze() {
    if (!pendingFile || !schoolId) return;
    setCaptureError(null);
    try {
      setCapturePhase("uploading");
      const compressed = await compressImage(pendingFile);
      const newPendingStudentId = generatePendingStudentId(schoolId);
      const storagePath = `schools/${schoolId}/students/${newPendingStudentId}/documents/${Date.now()}-${compressed.name}`;
      await uploadBytes(ref(storage, storagePath), compressed);

      setCapturePhase("analyzing");
      const { data } = await extractRegistrationDocument({ schoolId, storagePath, mimeType: compressed.type });
      setPendingStudentId(newPendingStudentId);
      setDocumentStoragePath(storagePath);
      setExtracted(data.extracted);
      setForm((f) => ({
        ...f,
        nom: data.extracted.nom ?? f.nom,
        prenom: data.extracted.prenom ?? f.prenom,
        dateNaissance: data.extracted.dateNaissance ?? f.dateNaissance,
        lieuNaissance: data.extracted.lieuNaissance ?? f.lieuNaissance,
        sexe: data.extracted.sexe ?? f.sexe,
        parentNom: data.extracted.nomPere ?? data.extracted.nomMere ?? f.parentNom,
      }));
    } catch (err) {
      setCaptureError(classifyCallableError(err).message);
      setCapturePhase("error");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    setSubmitting(true);
    try {
      const { data } = await registerStudent({
        schoolId,
        classId: form.classId,
        nom: form.nom,
        prenom: form.prenom,
        dateNaissance: form.dateNaissance || undefined,
        lieuNaissance: form.lieuNaissance || undefined,
        sexe: form.sexe || undefined,
        isRepeater: form.isRepeater,
        parent: form.parentNom
          ? { nom: form.parentNom, telephone: form.parentTelephone, email: form.parentEmail || undefined }
          : undefined,
        registrationMethod: mode === "capture" ? "capture_document" : "saisie_manuelle",
        ...(mode === "capture" && pendingStudentId && documentStoragePath
          ? {
              pendingStudentId,
              documents: [
                { type: "acte_naissance", storagePath: documentStoragePath, ocrExtractedData: extracted, verifiedByAdmin: true },
              ],
            }
          : {}),
      });
      setResult(data);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReceipt(action: "preview" | "download" | "share") {
    if (!schoolId || !result) return;
    setReceiptLoading(true);
    try {
      const { data } = await generateRegistrationReceipt({ schoolId, studentId: result.studentId });
      if (action === "preview") previewBase64Pdf(data.pdfBase64);
      else if (action === "download") downloadBase64Pdf(data.pdfBase64, data.fileName);
      else {
        const shared = await shareBase64Pdf(data.pdfBase64, data.fileName);
        if (!shared) downloadBase64Pdf(data.pdfBase64, data.fileName);
      }
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setReceiptLoading(false);
    }
  }

  if (result) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
          <CheckIcon className="h-6 w-6" />
        </div>
        <p className="mt-4 text-title text-neutral-900">Élève inscrit</p>
        <p className="mt-1 text-body text-neutral-600">
          Matricule : <strong>{result.matricule}</strong>
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="secondary" onClick={() => navigate("/eleves")}>
            Retour à la liste
          </Button>
          <Button loading={receiptLoading} onClick={() => handleReceipt("preview")}>
            Générer le reçu
          </Button>
        </div>
      </Card>
    );
  }

  const showModeToggle = capturePhase === "idle" || capturePhase === "error";
  const showCaptureFlow = mode === "capture" && !extracted;
  const showForm = mode === "manuelle" || !!extracted;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 lg:pb-6">
      {showModeToggle && (
        <div className="inline-flex w-fit rounded-lg border border-neutral-200 bg-neutral-50 p-1">
          <button
            type="button"
            onClick={() => setMode("manuelle")}
            className={`rounded px-4 py-2 text-body font-medium ${mode === "manuelle" ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600"}`}
          >
            Saisie manuelle
          </button>
          <button
            type="button"
            onClick={() => setMode("capture")}
            className={`rounded px-4 py-2 text-body font-medium ${mode === "capture" ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600"}`}
          >
            Capture de document
          </button>
        </div>
      )}

      {showCaptureFlow && (
        <>
          {capturePhase === "idle" && (
            <Card className="flex flex-col items-center gap-4 py-2xl text-center">
              <CameraIcon className="h-10 w-10 text-brand-600" />
              <div>
                <p className="text-title text-neutral-900">Photographier l'acte de naissance</p>
                <p className="mt-1 max-w-[40ch] text-body text-neutral-500">
                  Cadrez tout le document, à plat, bien éclairé — la qualité de la photo conditionne la qualité de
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
                  onChange={handlePickDocument}
                  className="hidden"
                />
              </label>
            </Card>
          )}

          {capturePhase === "preview" && previewUrl && (
            <div className="flex flex-col gap-4">
              <img src={previewUrl} alt="Aperçu de l'acte de naissance" className="max-h-[70vh] w-full rounded-lg object-contain" />
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={resetCapture}>
                  Reprendre
                </Button>
                <Button fullWidth onClick={handleAnalyze}>
                  Continuer
                </Button>
              </div>
            </div>
          )}

          {(capturePhase === "uploading" || capturePhase === "analyzing") && (
            <Card className="flex flex-col items-center gap-3 py-2xl text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600 motion-reduce:animate-none" />
              <p className="text-body text-neutral-700">
                {capturePhase === "uploading" ? "Envoi de la photo…" : "Extraction des informations…"}
              </p>
            </Card>
          )}

          {capturePhase === "error" && (
            <Card className="flex flex-col items-center gap-4 py-2xl text-center">
              <p className="text-body text-danger-600">{captureError}</p>
              <div className="flex gap-3">
                <Button variant="secondary" onClick={resetCapture}>
                  Réessayer
                </Button>
                <Button variant="secondary" onClick={() => setMode("manuelle")}>
                  Saisir manuellement
                </Button>
              </div>
            </Card>
          )}
        </>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {extracted && (
            <Card className="border-info-200 bg-info-50">
              <p className="text-body font-medium text-info-700">
                Champs extraits automatiquement
                {extracted.confidenceScore != null ? ` (confiance : ${Math.round(extracted.confidenceScore * 100)}%)` : ""}
              </p>
              <p className="mt-1 text-caption text-info-700">Vérifiez et corrigez si nécessaire avant de valider.</p>
              {(extracted.nomPere || extracted.nomMere) && (
                <p className="mt-1 text-caption text-info-700">
                  Filiation détectée — {extracted.nomPere && `Père : ${extracted.nomPere}`}
                  {extracted.nomPere && extracted.nomMere ? " · " : ""}
                  {extracted.nomMere && `Mère : ${extracted.nomMere}`}
                </p>
              )}
              <button type="button" onClick={resetCapture} className="mt-2 text-caption font-medium text-info-700 underline underline-offset-2">
                Reprendre la photo
              </button>
            </Card>
          )}

          <section className="flex flex-col gap-4">
            <h2 className="text-title text-neutral-900">Identité de l'élève</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Nom" required value={form.nom} onChange={(e) => setField("nom", e.target.value)} />
              <Field label="Prénom" required value={form.prenom} onChange={(e) => setField("prenom", e.target.value)} />
              <Field
                label="Date de naissance"
                type="date"
                value={form.dateNaissance}
                onChange={(e) => setField("dateNaissance", e.target.value)}
              />
              <Field
                label="Lieu de naissance"
                value={form.lieuNaissance}
                onChange={(e) => setField("lieuNaissance", e.target.value)}
              />
              <div className="flex flex-col gap-1">
                <label className="text-body font-medium text-neutral-800" htmlFor="sexe">
                  Sexe
                </label>
                <select
                  id="sexe"
                  value={form.sexe}
                  onChange={(e) => setField("sexe", e.target.value as "" | "M" | "F")}
                  className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <option value="">—</option>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-body font-medium text-neutral-800" htmlFor="classe">
                  Classe
                </label>
                <select
                  id="classe"
                  required
                  value={form.classId}
                  onChange={(e) => setField("classId", e.target.value)}
                  className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <option value="" disabled>
                    Choisir une classe
                  </option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Toggle label="Redoublant" checked={form.isRepeater} onChange={(v) => setField("isRepeater", v)} />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-title text-neutral-900">Filiation</h2>
            <Field label="Nom du parent" value={form.parentNom} onChange={(e) => setField("parentNom", e.target.value)} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Téléphone du parent"
                type="tel"
                inputMode="tel"
                value={form.parentTelephone}
                onChange={(e) => setField("parentTelephone", e.target.value)}
              />
              <Field
                label="Email du parent"
                type="email"
                value={form.parentEmail}
                onChange={(e) => setField("parentEmail", e.target.value)}
              />
            </div>
          </section>

          {error && <p className="text-body text-danger-600">{error}</p>}

          <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <Button type="submit" fullWidth loading={submitting} className="lg:w-auto">
              Inscrire l'élève
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

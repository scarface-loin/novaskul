import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Card, CheckIcon, Spinner, Toggle, classifyCallableError } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { backend } from "../../lib/api";
import { listenClasses, listenStudents } from "../../lib/firestore";
import { extractStudentList, registerStudentsBatch } from "../../lib/callables";
import { findDuplicates, newRowKey, summarizeImport, toImportRows, type ImportRow } from "../../lib/studentImport";
import type { SchoolClass, Student } from "../../lib/types";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/*,.pdf,.docx,.xlsx,.xls,.csv";
const DOC_REFUSED = "Ce format Word ancien n'est pas lu. Enregistrez le fichier en .docx ou en PDF.";

type Phase = "choose" | "reading" | "review" | "saving" | "done";

const inputClass =
  "min-h-touch w-full rounded border border-neutral-300 bg-white px-2 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

/** Inscription d'une classe entière à partir d'une liste (photo, PDF, Word, Excel) lue par
 * Gemini (extractStudentList), relue et corrigée ici, puis inscrite en un seul lot
 * (registerStudentsBatch). Spec 2026-12-09-import-liste-eleves-design.md, §4. */
export function ImportStudents() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { schoolId, user } = useAuth();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [existing, setExisting] = useState<Student[]>([]);
  const [classId, setClassId] = useState(params.get("classe") ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>("choose");
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [placesRestantes, setPlacesRestantes] = useState(0);
  const [doneCount, setDoneCount] = useState(0);

  useEffect(() => {
    if (!schoolId) return;
    const stopClasses = listenClasses(schoolId, setClasses, () => {});
    const stopStudents = listenStudents(schoolId, setExisting, () => {});
    return () => {
      stopClasses();
      stopStudents();
    };
  }, [schoolId]);

  const className = classes.find((c) => c.id === classId)?.name ?? "";
  const summary = useMemo(() => summarizeImport(rows, placesRestantes), [rows, placesRestantes]);
  const duplicates = useMemo(
    () => findDuplicates(rows, existing.filter((s) => s.status === "inscrit")),
    [rows, existing]
  );

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    setError(null);
    if (picked && /\.doc$/i.test(picked.name)) {
      setError(DOC_REFUSED);
      setFile(null);
      return;
    }
    if (picked && picked.size >= MAX_FILE_BYTES) {
      setError("Le fichier dépasse 10 Mo. Envoyez une photo plus légère ou un fichier plus petit.");
      setFile(null);
      return;
    }
    setFile(picked);
  }

  async function read() {
    if (!schoolId || !user || !file || !classId) return;
    setError(null);
    setPhase("reading");
    try {
      const safeName = file.name.replace(/[^\w.-]+/g, "_");
      const storagePath = `schools/${schoolId}/studentImports/${user.uid}/${Date.now()}-${safeName}`;
      await backend.uploadFile(storagePath, file);
      const { data } = await extractStudentList({
        schoolId,
        storagePath,
        mimeType: file.type || "application/octet-stream",
        fileName: file.name,
      });
      setRows(toImportRows(data.students));
      setPlacesRestantes(data.placesRestantes);
      setPhase("review");
    } catch (err) {
      setError(classifyCallableError(err).message);
      setPhase("choose");
    }
  }

  function updateRow(key: string, patch: Partial<ImportRow>) {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((current) => [
      ...current,
      { key: newRowKey(), included: true, nom: "", prenom: "", sexe: null, dateNaissance: null, isRepeater: false, lowConfidence: false },
    ]);
  }

  async function submit() {
    if (!schoolId || !summary.canSubmit) return;
    setError(null);
    setPhase("saving");
    try {
      const students = rows
        .filter((r) => r.included)
        .map(({ nom, prenom, sexe, dateNaissance, isRepeater }) => ({ nom, prenom, sexe, dateNaissance, isRepeater }));
      const { data } = await registerStudentsBatch({ schoolId, classId, students });
      setDoneCount(data.count);
      setPhase("done");
    } catch (err) {
      setError(classifyCallableError(err).message);
      setPhase("review");
    }
  }

  if (phase === "done") {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
          <CheckIcon className="h-6 w-6" />
        </div>
        <p className="mt-4 text-title text-neutral-900">
          {doneCount} élève{doneCount > 1 ? "s" : ""} inscrit{doneCount > 1 ? "s" : ""} dans {className}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="secondary" onClick={() => navigate("/eleves")}>
            Voir les élèves
          </Button>
          <Button onClick={() => navigate(`/classes/${classId}`)}>Voir la classe</Button>
        </div>
      </Card>
    );
  }

  if (phase === "choose" || phase === "reading") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 lg:pb-6">
        <Card className="flex flex-col gap-4">
          <div>
            <p className="text-title text-neutral-900">Importer une liste d'élèves</p>
            <p className="mt-1 text-body text-neutral-500">
              Photo, PDF, Word (.docx) ou Excel. La liste est lue automatiquement, puis vous la vérifiez avant
              toute inscription.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="import-classe" className="text-body font-medium text-neutral-800">
              Classe
            </label>
            <select
              id="import-classe"
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className={inputClass}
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
            <label htmlFor="import-fichier" className="text-body font-medium text-neutral-800">
              Fichier de la liste
            </label>
            <input id="import-fichier" type="file" accept={ACCEPT} onChange={pickFile} className="text-body" />
            <p className="text-caption text-neutral-500">10 Mo au maximum, 200 élèves au plus.</p>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-body text-danger-700">
              {error}
            </p>
          )}
          {phase === "reading" ? (
            <div className="flex items-center gap-3 text-body text-neutral-700" role="status">
              <Spinner /> Lecture de la liste…
            </div>
          ) : (
            <Button onClick={read} disabled={!classId || !file}>
              Lire la liste
            </Button>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 pb-24 lg:pb-6">
      <Card className="flex flex-col gap-2">
        <p className="text-title text-neutral-900">Vérifiez la liste · {className}</p>
        <p className="text-body text-neutral-600">
          {summary.found} élève{summary.found > 1 ? "s" : ""} trouvé{summary.found > 1 ? "s" : ""} · {placesRestantes}{" "}
          place{placesRestantes > 1 ? "s" : ""} restante{placesRestantes > 1 ? "s" : ""} sur votre palier
        </p>
        <p className="text-caption text-neutral-500">
          Les lignes surlignées ont été mal lues : corrigez-les puis cochez-les pour les inscrire.
        </p>
      </Card>

      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((r, index) => (
            <li
              key={r.key}
              className={`rounded-lg border p-3 ${r.lowConfidence ? "border-warning-300 bg-warning-50" : "border-neutral-200 bg-white"}`}
            >
              <div className="grid grid-cols-2 gap-2 md:grid-cols-[auto_1fr_1fr_6rem_10rem_auto_auto] md:items-center">
                <label className="col-span-2 flex items-center gap-2 text-body md:col-span-1">
                  <input
                    type="checkbox"
                    checked={r.included}
                    onChange={(e) => updateRow(r.key, { included: e.target.checked })}
                    className="h-5 w-5 accent-brand-700"
                    aria-label={`Inscrire la ligne ${index + 1}`}
                  />
                  <span className="text-caption text-neutral-500 md:hidden">Ligne {index + 1}</span>
                </label>
                <input
                  value={r.nom}
                  onChange={(e) => updateRow(r.key, { nom: e.target.value })}
                  placeholder="Nom"
                  aria-label={`Nom, ligne ${index + 1}`}
                  className={inputClass}
                />
                <input
                  value={r.prenom}
                  onChange={(e) => updateRow(r.key, { prenom: e.target.value })}
                  placeholder="Prénom"
                  aria-label={`Prénom, ligne ${index + 1}`}
                  className={inputClass}
                />
                <select
                  value={r.sexe ?? ""}
                  onChange={(e) => updateRow(r.key, { sexe: (e.target.value || null) as ImportRow["sexe"] })}
                  aria-label={`Sexe, ligne ${index + 1}`}
                  className={inputClass}
                >
                  <option value="">Sexe</option>
                  <option value="M">M</option>
                  <option value="F">F</option>
                </select>
                <input
                  type="date"
                  value={r.dateNaissance ?? ""}
                  onChange={(e) => updateRow(r.key, { dateNaissance: e.target.value || null })}
                  aria-label={`Date de naissance, ligne ${index + 1}`}
                  className={inputClass}
                />
                <Toggle
                  label="Redoublant"
                  checked={r.isRepeater}
                  onChange={(v) => updateRow(r.key, { isRepeater: v })}
                />
                <button
                  type="button"
                  onClick={() => setRows((current) => current.filter((x) => x.key !== r.key))}
                  className="min-h-touch rounded px-2 text-body text-danger-700 hover:bg-danger-50"
                >
                  Retirer
                </button>
              </div>
              {duplicates.has(r.key) && (
                <p className="mt-2 text-caption font-medium text-warning-700">Déjà inscrit ? Un élève porte déjà ce nom.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {summary.message && (
        <p role="alert" className="rounded-lg bg-warning-50 px-3 py-2 text-body text-warning-800">
          {summary.message}
          {summary.overQuota && (
            <>
              {" "}
              <a href="https://novaskul.com" className="font-medium underline">
                Demander plus de places
              </a>
            </>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-body text-danger-700">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <div className="flex gap-2">
          <Button variant="secondary" onClick={addRow} disabled={phase === "saving"}>
            Ajouter une ligne
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setRows([]);
              setPhase("choose");
            }}
            disabled={phase === "saving"}
          >
            Autre fichier
          </Button>
        </div>
        <Button onClick={submit} disabled={!summary.canSubmit || phase === "saving"}>
          {phase === "saving"
            ? "Inscription…"
            : `Inscrire ${summary.selected} élève${summary.selected > 1 ? "s" : ""}`}
        </Button>
      </div>
      <p className="text-caption text-neutral-500">
        <Link to="/eleves" className="underline">
          Annuler
        </Link>{" "}
        — rien n'est inscrit tant que vous n'avez pas cliqué sur « Inscrire ».
      </p>
    </div>
  );
}

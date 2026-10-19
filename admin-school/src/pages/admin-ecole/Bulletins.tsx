import { useEffect, useMemo, useState } from "react";
import { getDownloadURL, ref } from "firebase/storage";
import {
  Button,
  Card,
  ChevronRightIcon,
  ConfirmDialog,
  NumberStepper,
  SkeletonList,
  Toggle,
  classifyCallableError,
  previewBase64Pdf,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { storage } from "../../lib/firebase";
import {
  getSchool,
  listenAcademicPeriods,
  listenClassBulletin,
  listenClassBulletins,
  listenClasses,
  listenStudentsByClass,
} from "../../lib/firestore";
import {
  computeClassResults,
  confirmAndStoreBulletins,
  generateBulletinPDF,
  type ComputeClassResultsResult,
} from "../../lib/callables";
import type { AcademicPeriod, Bulletin, BulletinTemplateConfig, SchoolClass, Student } from "../../lib/types";

const counterPattern = /^(absences|exclusions|consignes)/i;

function defaultFieldMap(keys: string[]): Record<string, string | number> {
  const map: Record<string, string | number> = {};
  for (const k of keys) map[k] = counterPattern.test(k) ? 0 : "Non";
  return map;
}

/** Génération des bulletins (section 7.4) : ordre strict computeClassResults -> aperçu optionnel
 * -> confirmAndStoreBulletins (irréversible en pratique). */
export function Bulletins() {
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [config, setConfig] = useState<BulletinTemplateConfig | null>(null);
  const [classId, setClassId] = useState("");
  const [periodId, setPeriodId] = useState("");

  const [computing, setComputing] = useState(false);
  const [computeError, setComputeError] = useState<string | null>(null);
  const [results, setResults] = useState<ComputeClassResultsResult | null>(null);

  const [disciplineByStudentId, setDisciplineByStudentId] = useState<Record<string, Record<string, string | number>>>({});
  const [travailByStudentId, setTravailByStudentId] = useState<Record<string, Record<string, string | number>>>({});
  const [decisionByStudentId, setDecisionByStudentId] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Bulletins déjà confirmés pour la classe/période sélectionnée — lus en direct depuis Firestore
  // (pas seulement en mémoire après un confirmAndStoreBulletins de cette session) pour rester
  // consultables après un rechargement de page, sans avoir à relancer computeClassResults.
  const [existingClassBulletin, setExistingClassBulletin] = useState<{ pdfStoragePath?: string; studentCount: number } | null>(null);
  const [existingBulletins, setExistingBulletins] = useState<Bulletin[]>([]);
  const [classStudents, setClassStudents] = useState<Student[]>([]);

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenAcademicPeriods(schoolId, setPeriods, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    getSchool(schoolId).then((s) => setConfig(s?.bulletinTemplateConfig ?? null));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId || !classId || !periodId) {
      setExistingClassBulletin(null);
      setExistingBulletins([]);
      return;
    }
    const unsubClassBulletin = listenClassBulletin(schoolId, classId, periodId, setExistingClassBulletin, () => {});
    const unsubBulletins = listenClassBulletins(schoolId, classId, periodId, setExistingBulletins, () => {});
    const unsubStudents = listenStudentsByClass(schoolId, classId, setClassStudents, () => {});
    return () => {
      unsubClassBulletin();
      unsubBulletins();
      unsubStudents();
    };
  }, [schoolId, classId, periodId]);

  const studentName = (studentId: string) => {
    const s = classStudents.find((s) => s.id === studentId);
    return s ? `${s.nom} ${s.prenom}` : studentId;
  };

  async function handleDownload(storagePath: string) {
    try {
      const url = await getDownloadURL(ref(storage, storagePath));
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      showToast({ message: (err as Error).message, tone: "error" });
    }
  }

  const disciplineKeys = config?.champsDiscipline ?? [];
  const travailKeys = config?.mentionsTravail ?? [];
  const decisions = config?.decisionsConseilClasse ?? [];

  async function handleCompute() {
    if (!schoolId || !classId || !periodId) return;
    setComputeError(null);
    setComputing(true);
    try {
      const { data } = await computeClassResults({ schoolId, classId, periodId });
      setResults(data);
      const discipline: Record<string, Record<string, string | number>> = {};
      const travail: Record<string, Record<string, string | number>> = {};
      const decision: Record<string, string> = {};
      for (const r of data.results) {
        discipline[r.studentId] = defaultFieldMap(disciplineKeys);
        travail[r.studentId] = defaultFieldMap(travailKeys);
        decision[r.studentId] = decisions[0] ?? "";
      }
      setDisciplineByStudentId(discipline);
      setTravailByStudentId(travail);
      setDecisionByStudentId(decision);
    } catch (err) {
      setComputeError(classifyCallableError(err).message);
    } finally {
      setComputing(false);
    }
  }

  async function handlePreview(studentId: string) {
    if (!schoolId || !periodId) return;
    try {
      const { data } = await generateBulletinPDF({
        schoolId,
        studentId,
        periodId,
        discipline: disciplineByStudentId[studentId],
        travail: travailByStudentId[studentId],
        decision: decisionByStudentId[studentId],
      });
      previewBase64Pdf(data.pdfBase64);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    }
  }

  async function handleConfirm() {
    if (!schoolId || !classId || !periodId) return;
    setConfirming(true);
    try {
      const { data } = await confirmAndStoreBulletins({
        schoolId,
        classId,
        periodId,
        disciplineByStudentId,
        travailByStudentId,
        decisionByStudentId,
      });
      showToast({ message: `Bulletins de ${data.studentCount} élève(s) stockés.`, tone: "success" });
      // Pas besoin de mettre à jour d'état local ici : listenClassBulletin/listenClassBulletins
      // (ci-dessus) captent l'écriture en temps réel et rafraîchissent la carte "déjà générés".
      setConfirmOpen(false);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setConfirming(false);
    }
  }

  const selectedClassName = useMemo(() => classes.find((c) => c.id === classId)?.name, [classes, classId]);

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div>
        <p className="text-title text-neutral-900">Bulletins</p>
        <p className="text-body text-neutral-500">Calculer les résultats, prévisualiser, puis confirmer et stocker.</p>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="bulletin-class">
              Classe
            </label>
            <select
              id="bulletin-class"
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setResults(null);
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
            <label className="text-body font-medium text-neutral-800" htmlFor="bulletin-period">
              Période
            </label>
            <select
              id="bulletin-period"
              value={periodId}
              onChange={(e) => {
                setPeriodId(e.target.value);
                setResults(null);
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
        </div>
        <Button className="mt-4 sm:w-auto" loading={computing} disabled={!classId || !periodId} onClick={handleCompute}>
          Calculer les résultats
        </Button>
        {computeError && <p className="mt-2 text-body text-danger-600">{computeError}</p>}
        {existingClassBulletin && !results && (
          <p className="mt-2 text-caption text-neutral-500">
            Des bulletins ont déjà été confirmés pour cette classe et cette période — recalculer puis reconfirmer les
            remplacera.
          </p>
        )}
      </Card>

      {existingClassBulletin && (
        <Card>
          <p className="text-title text-neutral-900">Bulletins déjà générés</p>
          <p className="mt-1 text-caption text-neutral-500">
            {existingClassBulletin.studentCount} élève(s) — confirmés lors d'une session précédente ou plus tôt.
          </p>
          {existingBulletins.some((b) => b.staleAfterCorrection) && (
            <p className="mt-2 rounded border border-warning-200 bg-warning-50 px-3 py-2 text-caption font-medium text-warning-700">
              Une ou plusieurs notes ont été corrigées depuis ce calcul — résultats à recalculer
              (« Calculer les résultats ») avant de redistribuer les bulletins concernés.
            </p>
          )}
          {existingClassBulletin.pdfStoragePath && (
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => handleDownload(existingClassBulletin.pdfStoragePath!)}
            >
              Télécharger le PDF de classe
            </Button>
          )}
          {existingBulletins.length > 0 && (
            <ul className="mt-4 flex flex-col divide-y divide-neutral-100">
              {existingBulletins
                .slice()
                .sort((a, b) => studentName(a.studentId).localeCompare(studentName(b.studentId)))
                .map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-body text-neutral-800">
                      {studentName(b.studentId)}
                      {b.staleAfterCorrection && (
                        <span className="ml-2 text-caption font-medium text-warning-700">À recalculer</span>
                      )}
                    </span>
                    {b.pdfStoragePath ? (
                      <button
                        type="button"
                        onClick={() => handleDownload(b.pdfStoragePath!)}
                        className="text-caption font-medium text-brand-700 hover:underline"
                      >
                        Télécharger
                      </button>
                    ) : (
                      <span className="text-caption text-neutral-400">Non disponible</span>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </Card>
      )}

      {computing && <SkeletonList count={4} />}

      {results && (
        <>
          <Card>
            <p className="text-title text-neutral-900">{selectedClassName}</p>
            <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-caption text-neutral-500">Effectif</dt>
                <dd className="text-body text-neutral-900">{results.classProfileSnapshot.effectif}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Moyenne classe</dt>
                <dd className="text-body text-neutral-900">{results.classProfileSnapshot.moyenneClasse.toFixed(2)}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Min / Max</dt>
                <dd className="text-body text-neutral-900">
                  {results.classProfileSnapshot.moyenneMin.toFixed(2)} / {results.classProfileSnapshot.moyenneMax.toFixed(2)}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Taux de réussite</dt>
                <dd className="text-body text-neutral-900">{results.classProfileSnapshot.tauxReussite.toFixed(0)}%</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-0">
            <ul className="flex flex-col divide-y divide-neutral-100">
              {results.results.map((r) => (
                <li key={r.studentId}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expandedId === r.studentId ? null : r.studentId)}
                    className="flex w-full items-center justify-between gap-3 px-lg py-3 text-left hover:bg-neutral-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-body font-medium text-neutral-900">{r.fullName}</p>
                      <p className="text-caption text-neutral-500">
                        Moyenne {r.moyenneGenerale.toFixed(2)} · Rang {r.rang}
                      </p>
                    </div>
                    <ChevronRightIcon
                      className={`h-5 w-5 shrink-0 text-neutral-400 transition-transform ${expandedId === r.studentId ? "rotate-90" : ""}`}
                    />
                  </button>
                  {expandedId === r.studentId && (
                    <div className="flex flex-col gap-4 border-t border-neutral-100 bg-neutral-50 px-lg py-4">
                      {disciplineKeys.length > 0 && (
                        <div>
                          <p className="text-caption font-medium uppercase text-neutral-500">Discipline</p>
                          {disciplineKeys.map((key) =>
                            counterPattern.test(key) ? (
                              <NumberStepper
                                key={key}
                                label={key}
                                value={Number(disciplineByStudentId[r.studentId]?.[key] ?? 0)}
                                onChange={(v) =>
                                  setDisciplineByStudentId((prev) => ({
                                    ...prev,
                                    [r.studentId]: { ...prev[r.studentId], [key]: v },
                                  }))
                                }
                              />
                            ) : (
                              <Toggle
                                key={key}
                                label={key}
                                checked={disciplineByStudentId[r.studentId]?.[key] === "Oui"}
                                onChange={(checked) =>
                                  setDisciplineByStudentId((prev) => ({
                                    ...prev,
                                    [r.studentId]: { ...prev[r.studentId], [key]: checked ? "Oui" : "Non" },
                                  }))
                                }
                              />
                            )
                          )}
                        </div>
                      )}
                      {travailKeys.length > 0 && (
                        <div>
                          <p className="text-caption font-medium uppercase text-neutral-500">Travail</p>
                          {travailKeys.map((key) => (
                            <Toggle
                              key={key}
                              label={key}
                              checked={travailByStudentId[r.studentId]?.[key] === "Oui"}
                              onChange={(checked) =>
                                setTravailByStudentId((prev) => ({
                                  ...prev,
                                  [r.studentId]: { ...prev[r.studentId], [key]: checked ? "Oui" : "Non" },
                                }))
                              }
                            />
                          ))}
                        </div>
                      )}
                      {decisions.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <label className="text-caption font-medium uppercase text-neutral-500" htmlFor={`decision-${r.studentId}`}>
                            Décision du conseil de classe
                          </label>
                          <select
                            id={`decision-${r.studentId}`}
                            value={decisionByStudentId[r.studentId] ?? ""}
                            onChange={(e) =>
                              setDecisionByStudentId((prev) => ({ ...prev, [r.studentId]: e.target.value }))
                            }
                            className="min-h-touch w-fit rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                          >
                            {decisions.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <Button variant="secondary" className="w-fit" onClick={() => handlePreview(r.studentId)}>
                        Aperçu du bulletin
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="border-warning-200 bg-warning-50">
            <p className="text-body font-medium text-warning-700">Confirmer et stocker les bulletins de la classe</p>
            <p className="mt-1 text-caption text-warning-700">
              Action irréversible en pratique : chaque bulletin sera définitivement stocké et remis aux élèves.
            </p>
            <Button variant="danger" className="mt-3" onClick={() => setConfirmOpen(true)}>
              Confirmer et stocker
            </Button>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Stocker définitivement les bulletins ?"
        message="Cette action stockera définitivement les bulletins de toute la classe. Elle est irréversible en pratique."
        danger
        loading={confirming}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

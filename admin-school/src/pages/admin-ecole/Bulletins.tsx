import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  ChevronRightIcon,
  ConfirmDialog,
  NumberStepper,
  SkeletonList,
  Toggle,
  classifyCallableError,
  openPdfTab,
  previewBase64Pdf,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { backend } from "../../lib/api";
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
import { bulletinTypeOptions, parseBulletinType, type BulletinTypeValue } from "../../lib/periods";

const counterPattern = /^(absences|exclusions|consignes)/i;
// Cases remplies automatiquement depuis les heures d'absence saisies par séquence.
const AUTO_ABSENCE_KEYS = new Set(["absencesJustifiees", "absencesNonJustifiees", "absencesTotales", "absencesNJ"]);
const fmt = (n: number | null | undefined) => (n != null ? n.toFixed(2) : "-");

function defaultFieldMap(keys: string[]): Record<string, string | number> {
  const map: Record<string, string | number> = {};
  for (const k of keys) map[k] = counterPattern.test(k) ? 0 : "Non";
  return map;
}

/** Génération des bulletins (section 7.4) : ordre strict computeClassResults -> aperçu optionnel
 * -> confirmAndStoreBulletins (irréversible en pratique). Bulletin de séquence ou de trimestre ;
 * le dernier trimestre porte le bilan annuel. La secrétaire pédagogique prépare (calcul, aperçu)
 * mais ne confirme pas. */
export function Bulletins() {
  const { schoolId, role } = useAuth();
  const canConfirm = role === "admin_ecole" || role === "censeur";
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [config, setConfig] = useState<BulletinTemplateConfig | null>(null);
  const [classId, setClassId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [bulletinType, setBulletinType] = useState<BulletinTypeValue>("trimestre");

  const [computing, setComputing] = useState(false);
  /** Élève dont l'aperçu est en cours de génération (le serveur gratuit peut mettre du temps). */
  const [previewingId, setPreviewingId] = useState<string | null>(null);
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

  const selectedPeriod = periods.find((p) => p.id === periodId);
  const typeOptions = useMemo(
    () => (selectedPeriod ? bulletinTypeOptions(selectedPeriod, periods, config ?? undefined) : []),
    [selectedPeriod, periods, config]
  );
  const scope = parseBulletinType(bulletinType);
  const suffix = scope.sequenceKey ? `_${scope.sequenceKey}` : "";

  useEffect(() => {
    if (!schoolId || !classId || !periodId) {
      setExistingClassBulletin(null);
      setExistingBulletins([]);
      return;
    }
    const unsubClassBulletin = listenClassBulletin(schoolId, classId, periodId, suffix, setExistingClassBulletin, () => {});
    // Seulement les bulletins du type choisi (les anciens, sans `scope`, sont des trimestres).
    const unsubBulletins = listenClassBulletins(
      schoolId,
      classId,
      periodId,
      (all) =>
        setExistingBulletins(
          all.filter((b) => (b.scope ?? "trimestre") === scope.scope && (scope.scope !== "sequence" || b.sequenceKey === scope.sequenceKey))
        ),
      () => {}
    );
    const unsubStudents = listenStudentsByClass(schoolId, classId, setClassStudents, () => {});
    return () => {
      unsubClassBulletin();
      unsubBulletins();
      unsubStudents();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, classId, periodId, bulletinType]);

  const studentName = (studentId: string) => {
    const s = classStudents.find((s) => s.id === studentId);
    return s ? `${s.nom} ${s.prenom}` : studentId;
  };

  async function handleDownload(storagePath: string) {
    try {
      const url = await backend.fileUrl(storagePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      showToast({ message: (err as Error).message, tone: "error" });
    }
  }

  const disciplineKeys = (config?.champsDiscipline ?? []).filter((k) => !AUTO_ABSENCE_KEYS.has(k));
  const hasAutoAbsences = (config?.champsDiscipline ?? []).some((k) => AUTO_ABSENCE_KEYS.has(k));
  // Décision du conseil de classe : sur les bulletins de trimestre seulement.
  const withDecision = scope.scope === "trimestre";
  const travailKeys = config?.mentionsTravail ?? [];
  const decisions = withDecision ? config?.decisionsConseilClasse ?? [] : [];

  async function handleCompute() {
    if (!schoolId || !classId || !periodId) return;
    setComputeError(null);
    setComputing(true);
    try {
      const { data } = await computeClassResults({ schoolId, classId, periodId, ...scope });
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
    if (!schoolId || !periodId || previewingId) return;
    setPreviewingId(studentId);
    // Onglet ouvert au clic (avant l'attente) : sinon le navigateur bloque l'ouverture du PDF.
    const tab = openPdfTab();
    try {
      const { data } = await generateBulletinPDF({
        schoolId,
        studentId,
        periodId,
        ...scope,
        discipline: disciplineByStudentId[studentId],
        travail: travailByStudentId[studentId],
        decision: withDecision ? decisionByStudentId[studentId] : undefined,
      });
      previewBase64Pdf(data.pdfBase64, tab, `bulletin-${studentId}.pdf`);
    } catch (err) {
      tab?.close();
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setPreviewingId(null);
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
        ...scope,
        disciplineByStudentId,
        travailByStudentId,
        decisionByStudentId: withDecision ? decisionByStudentId : undefined,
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
                setBulletinType("trimestre");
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
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label className="text-body font-medium text-neutral-800" htmlFor="bulletin-type">
              Type de bulletin
            </label>
            <select
              id="bulletin-type"
              value={bulletinType}
              disabled={!selectedPeriod}
              onChange={(e) => {
                setBulletinType(e.target.value as BulletinTypeValue);
                setResults(null);
              }}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50"
            >
              {typeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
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
            Des bulletins de ce type ont déjà été confirmés pour cette classe et cette période — recalculer puis
            reconfirmer les remplacera.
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
            <p className="text-caption text-neutral-500">{results.title}</p>
            <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-caption text-neutral-500">Effectif</dt>
                <dd className="text-body text-neutral-900">{results.classProfileSnapshot?.effectif ?? results.studentCount}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Moyenne classe</dt>
                <dd className="text-body text-neutral-900">{fmt(results.classProfileSnapshot?.moyenneClasse)}</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Min / Max</dt>
                <dd className="text-body text-neutral-900">
                  {fmt(results.classProfileSnapshot?.moyenneMin)} / {fmt(results.classProfileSnapshot?.moyenneMax)}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Taux de réussite</dt>
                <dd className="text-body text-neutral-900">{results.classProfileSnapshot?.tauxReussite != null ? `${results.classProfileSnapshot.tauxReussite.toFixed(0)}%` : "-"}</dd>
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
                        Moyenne {fmt(r.moyenneGenerale)} · Rang {r.rang ?? "-"}
                        {r.annual && ` · Annuel ${fmt(r.annual.moyenneGenerale)} (rang ${r.annual.rang ?? "-"})`}
                      </p>
                    </div>
                    <ChevronRightIcon
                      className={`h-5 w-5 shrink-0 text-neutral-400 transition-transform ${expandedId === r.studentId ? "rotate-90" : ""}`}
                    />
                  </button>
                  {expandedId === r.studentId && (
                    <div className="flex flex-col gap-4 border-t border-neutral-100 bg-neutral-50 px-lg py-4">
                      {hasAutoAbsences && (
                        <p className="text-caption text-neutral-500">
                          Les heures d'absence viennent de l'écran « Heures d'absence ».
                        </p>
                      )}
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
                      <Button
                        variant="secondary"
                        className="w-fit"
                        loading={previewingId === r.studentId}
                        disabled={previewingId !== null && previewingId !== r.studentId}
                        onClick={() => handlePreview(r.studentId)}
                      >
                        {previewingId === r.studentId ? "Génération du bulletin…" : "Aperçu du bulletin"}
                      </Button>
                      {previewingId === r.studentId && (
                        <div role="status" aria-live="polite" className="flex flex-col gap-1">
                          <div className="h-1.5 w-full overflow-hidden rounded bg-neutral-200">
                            <div className="h-full w-1/3 animate-[progress-slide_1.2s_ease-in-out_infinite] rounded bg-brand-600" />
                          </div>
                          <p className="text-caption text-neutral-500">
                            Le PDF se prépare, cela peut prendre jusqu'à une minute si le serveur était en veille.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {canConfirm ? (
            <Card className="border-warning-200 bg-warning-50">
              <p className="text-body font-medium text-warning-700">Confirmer et stocker les bulletins de la classe</p>
              <p className="mt-1 text-caption text-warning-700">
                Action irréversible en pratique : chaque bulletin sera définitivement stocké et remis aux élèves.
              </p>
              <Button variant="danger" className="mt-3" onClick={() => setConfirmOpen(true)}>
                Confirmer et stocker
              </Button>
            </Card>
          ) : (
            <Card>
              <p className="text-body text-neutral-700">
                Bulletins prêts : le proviseur ou le censeur les confirme et les stocke.
              </p>
            </Card>
          )}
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

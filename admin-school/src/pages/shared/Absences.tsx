import { useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, ErrorBanner, ClockIcon, SkeletonList, classifyCallableError, useToast } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import {
  getSchool,
  listenAbsenceHours,
  listenAcademicPeriods,
  listenClasses,
  listenStudentsByClass,
  type AbsenceHoursDoc,
} from "../../lib/firestore";
import { submitAbsenceHours } from "../../lib/callables";
import { sequencesOf } from "../../lib/periods";
import type { AcademicPeriod, BulletinTemplateConfig, SchoolClass, Student } from "../../lib/types";

interface Row {
  studentId: string;
  fullName: string;
  justifiees: string;
  nonJustifiees: string;
}

const selectClass =
  "min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:bg-neutral-50";
const inputClass =
  "min-h-touch w-20 rounded border border-neutral-300 px-2 text-right text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600";

/** Heures d'absence par élève et par séquence (justifiées / non justifiées). Elles remplissent
 * les cases « absences » des bulletins de séquence et de trimestre. */
export function Absences() {
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [config, setConfig] = useState<BulletinTemplateConfig | undefined>(undefined);
  const [classId, setClassId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [sequenceKey, setSequenceKey] = useState("");

  const [students, setStudents] = useState<Student[] | null>(null);
  const [existing, setExisting] = useState<AbsenceHoursDoc[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    const unsubClasses = listenClasses(schoolId, setClasses, (e) => setError(e.message));
    const unsubPeriods = listenAcademicPeriods(schoolId, setPeriods, (e) => setError(e.message));
    getSchool(schoolId).then((s) => setConfig(s?.bulletinTemplateConfig));
    return () => {
      unsubClasses();
      unsubPeriods();
    };
  }, [schoolId]);

  const sequences = useMemo(
    () => (periodId ? sequencesOf(periods.find((p) => p.id === periodId), config) : []),
    [periodId, periods, config]
  );

  useEffect(() => {
    setStudents(null);
    if (!schoolId || !classId) return;
    return listenStudentsByClass(schoolId, classId, setStudents, (e) => setError(e.message));
  }, [schoolId, classId]);

  useEffect(() => {
    setExisting(null);
    if (!schoolId || !classId || !periodId || !sequenceKey) return;
    return listenAbsenceHours(schoolId, classId, periodId, sequenceKey, setExisting, (e) => setError(e.message));
  }, [schoolId, classId, periodId, sequenceKey]);

  // Tableau pré-rempli avec les heures déjà enregistrées pour cette séquence.
  useEffect(() => {
    if (!students || !existing) {
      setRows([]);
      return;
    }
    const byId = new Map(existing.map((d) => [d.studentId, d]));
    setRows(
      students
        .slice()
        .sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`))
        .map((s) => {
          const d = byId.get(s.id);
          return {
            studentId: s.id,
            fullName: `${s.nom} ${s.prenom}`,
            justifiees: d ? String(d.justifiees) : "",
            nonJustifiees: d ? String(d.nonJustifiees) : "",
          };
        })
    );
  }, [students, existing]);

  function update(studentId: string, field: "justifiees" | "nonJustifiees", value: string) {
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, [field]: value } : r)));
  }

  async function handleSave() {
    if (!schoolId || !classId || !periodId || !sequenceKey || rows.length === 0) return;
    const toHours = (v: string) => (v.trim() === "" ? 0 : Number(v));
    const entries = rows.map((r) => ({
      studentId: r.studentId,
      justifiees: toHours(r.justifiees),
      nonJustifiees: toHours(r.nonJustifiees),
    }));
    if (entries.some((e) => !Number.isInteger(e.justifiees) || !Number.isInteger(e.nonJustifiees) || e.justifiees < 0 || e.nonJustifiees < 0)) {
      setError("Les heures d'absence sont des nombres entiers positifs.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { data } = await submitAbsenceHours({ schoolId, classId, periodId, sequenceKey, entries });
      showToast({ message: `Heures d'absence enregistrées pour ${data.count} élève(s).`, tone: "success" });
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSaving(false);
    }
  }

  const ready = classId && periodId && sequenceKey;
  const loading = ready && (students === null || existing === null) && !error;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div>
        <p className="text-title text-neutral-900">Heures d'absence</p>
        <p className="text-body text-neutral-500">
          Par séquence : elles s'ajoutent sur les bulletins de séquence et de trimestre.
        </p>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="abs-class">
              Classe
            </label>
            <select id="abs-class" value={classId} onChange={(e) => setClassId(e.target.value)} className={selectClass}>
              <option value="">Choisir…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="abs-period">
              Période
            </label>
            <select
              id="abs-period"
              value={periodId}
              onChange={(e) => {
                setPeriodId(e.target.value);
                setSequenceKey("");
              }}
              className={selectClass}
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
            <label className="text-body font-medium text-neutral-800" htmlFor="abs-sequence">
              Séquence
            </label>
            <select
              id="abs-sequence"
              value={sequenceKey}
              disabled={sequences.length === 0}
              onChange={(e) => setSequenceKey(e.target.value)}
              className={selectClass}
            >
              <option value="">Choisir…</option>
              {sequences.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {error && <ErrorBanner message={error} />}
      {loading && <SkeletonList count={5} />}

      {!ready && (
        <EmptyState
          icon={<ClockIcon className="h-10 w-10 text-brand-600" />}
          title="Choisissez une classe, une période et une séquence"
          description="Le tableau des élèves s'affiche ensuite, avec les heures déjà saisies."
        />
      )}

      {ready && !loading && rows.length === 0 && students?.length === 0 && (
        <EmptyState icon={<ClockIcon className="h-10 w-10" />} title="Aucun élève inscrit dans cette classe" description="" />
      )}

      {ready && rows.length > 0 && (
        <>
          <Card className="p-0">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-lg py-2 text-caption font-medium uppercase text-neutral-500">
              <span>Élève</span>
              <span className="flex gap-2">
                <span className="w-20 text-right">Justifiées</span>
                <span className="w-20 text-right">Non just.</span>
              </span>
            </div>
            <ul className="flex flex-col divide-y divide-neutral-100">
              {rows.map((r) => (
                <li key={r.studentId} className="flex items-center justify-between gap-3 px-lg py-2">
                  <span className="min-w-0 truncate text-body text-neutral-900">{r.fullName}</span>
                  <span className="flex shrink-0 gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={200}
                      step={1}
                      placeholder="0"
                      aria-label={`Heures justifiées de ${r.fullName}`}
                      value={r.justifiees}
                      onChange={(e) => update(r.studentId, "justifiees", e.target.value)}
                      className={inputClass}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={200}
                      step={1}
                      placeholder="0"
                      aria-label={`Heures non justifiées de ${r.fullName}`}
                      value={r.nonJustifiees}
                      onChange={(e) => update(r.studentId, "nonJustifiees", e.target.value)}
                      className={inputClass}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Button className="sm:w-auto" loading={saving} onClick={handleSave}>
            Enregistrer
          </Button>
        </>
      )}
    </div>
  );
}

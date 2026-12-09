import { useEffect, useState, type FormEvent } from "react";
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorBanner,
  Field,
  PlusIcon,
  SkeletonList,
  Toggle,
  TrashIcon,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { getSchool, listenAcademicPeriods } from "../../lib/firestore";
import {
  completePeriodSequences,
  createAcademicPeriod,
  createDefaultPeriods,
  deleteAcademicPeriod,
  updateAcademicPeriod,
  updateBulletinTemplateConfig,
  type AcademicPeriodInput,
} from "../../lib/callables";
import { StringListEditor } from "../../components/StringListEditor";
import type { AcademicPeriod, BulletinTemplateConfig, PeriodSequence } from "../../lib/types";

const emptyConfig: BulletinTemplateConfig = {
  bulletinScope: "trimestriel",
  sequencesParPeriode: [],
  regroupementParDomaine: false,
  domaines: [],
  seuilsAppreciation: [],
  seuilReussite: 10,
  champsDiscipline: [],
  mentionsTravail: [],
  decisionsConseilClasse: [],
};

export function BulletinSettings() {
  const { schoolId } = useAuth();
  const [periods, setPeriods] = useState<AcademicPeriod[] | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenAcademicPeriods(schoolId, setPeriods, () => {});
  }, [schoolId]);

  if (!schoolId) return null;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div>
        <p className="text-title text-neutral-900">Paramètres bulletin</p>
        <p className="text-body text-neutral-500">Périodes académiques et gabarit de bulletin, propres à l'établissement.</p>
      </div>

      <PeriodsCard schoolId={schoolId} periods={periods} />
      <TemplateConfigCard schoolId={schoolId} />
    </div>
  );
}

function PeriodsCard({ schoolId, periods }: { schoolId: string; periods: AcademicPeriod[] | null }) {
  const { showToast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicPeriod | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AcademicPeriod | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [defaulting, setDefaulting] = useState(false);

  const loading = periods === null;
  const missingSequences = (periods ?? []).some((p) => !p.sequences?.length);

  // 3 trimestres et 2 séquences par trimestre (secondaire et primaire).
  async function handleDefaults() {
    setDefaulting(true);
    try {
      if (periods?.length) {
        const { data } = await completePeriodSequences({ schoolId });
        showToast({ message: `Séquences ajoutées à ${data.updated} période(s).`, tone: "success" });
      } else {
        const { data } = await createDefaultPeriods({ schoolId });
        showToast({ message: `${data.created} trimestres créés, avec leurs séquences.`, tone: "success" });
      }
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setDefaulting(false);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAcademicPeriod({ schoolId, periodId: pendingDelete.id });
      showToast({ message: "Période supprimée.", tone: "success" });
      setPendingDelete(null);
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-title text-neutral-900">Périodes académiques</p>
        {!formOpen && (
          <Button variant="secondary" onClick={() => setFormOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Ajouter
          </Button>
        )}
      </div>

      {formOpen && <PeriodForm schoolId={schoolId} onDone={() => setFormOpen(false)} onCancel={() => setFormOpen(false)} />}

      {loading && <SkeletonList count={3} />}
      {!loading && periods.length === 0 && !formOpen && (
        <div className="mt-3 flex flex-col items-start gap-2">
          <p className="text-body text-neutral-500">Aucune période créée.</p>
          <Button size="md" loading={defaulting} onClick={handleDefaults}>
            Créer les périodes par défaut
          </Button>
          <p className="text-caption text-neutral-500">3 trimestres, 2 séquences par trimestre.</p>
        </div>
      )}
      {!loading && periods.length > 0 && missingSequences && !formOpen && (
        <div className="mt-3 flex flex-col items-start gap-2 rounded border border-warning-200 bg-warning-50 p-3">
          <p className="text-caption text-warning-700">
            Certaines périodes n'ont pas leurs séquences : elles reprennent la liste générale du gabarit.
          </p>
          <Button size="md" variant="secondary" loading={defaulting} onClick={handleDefaults}>
            Compléter les séquences
          </Button>
        </div>
      )}

      <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
        {periods?.map((p) =>
          editing?.id === p.id ? (
            <li key={p.id} className="py-3">
              <PeriodForm schoolId={schoolId} period={p} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-body font-medium text-neutral-900">{p.label}</p>
                <p className="text-caption text-neutral-500">
                  {p.type === "trimestre" ? "Trimestre" : "Semestre"}
                  {p.startDate ? ` · ${p.startDate} → ${p.endDate ?? "?"}` : ""}
                </p>
                {p.sequences?.length ? (
                  <p className="text-caption text-neutral-500">{p.sequences.map((q) => q.label).join(" · ")}</p>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="md" variant="secondary" onClick={() => setEditing(p)}>
                  Modifier
                </Button>
                <Button size="md" variant="secondary" aria-label={`Supprimer ${p.label}`} onClick={() => setPendingDelete(p)}>
                  <TrashIcon className="h-4 w-4" />
                </Button>
              </div>
            </li>
          )
        )}
      </ul>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Supprimer cette période ?"
        message={`« ${pendingDelete?.label} » sera définitivement supprimée.`}
        danger
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </Card>
  );
}

function PeriodForm({
  schoolId,
  period,
  onDone,
  onCancel,
}: {
  schoolId: string;
  period?: AcademicPeriod;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { showToast } = useToast();
  const [label, setLabel] = useState(period?.label ?? "");
  const [type, setType] = useState<"trimestre" | "semestre">(period?.type ?? "trimestre");
  const [order, setOrder] = useState(String(period?.order ?? ""));
  const [startDate, setStartDate] = useState(period?.startDate ?? "");
  const [endDate, setEndDate] = useState(period?.endDate ?? "");
  // Libellés modifiables ; les clés (seq1…seq6) restent celles des notes déjà saisies.
  const [sequences, setSequences] = useState<PeriodSequence[]>(period?.sequences ?? []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data: AcademicPeriodInput = {
        label,
        type,
        order: order ? Number(order) : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        ...(sequences.length ? { sequences: sequences.map((q) => ({ ...q, label: q.label.trim() || q.key })) } : {}),
      };
      if (period) {
        await updateAcademicPeriod({ schoolId, periodId: period.id, data });
        showToast({ message: "Période mise à jour.", tone: "success" });
      } else {
        await createAcademicPeriod({ schoolId, data });
        showToast({ message: "Période créée.", tone: "success" });
      }
      onDone();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3 rounded border border-neutral-200 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Libellé" required value={label} onChange={(e) => setLabel(e.target.value)} hint="Ex. 1er trimestre" />
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="period-type">
            Type
          </label>
          <select
            id="period-type"
            value={type}
            onChange={(e) => setType(e.target.value as "trimestre" | "semestre")}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            <option value="trimestre">Trimestre</option>
            <option value="semestre">Semestre</option>
          </select>
        </div>
        <Field
          label="Ordre"
          type="number"
          inputMode="numeric"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          hint="Détermine l'ordre d'affichage"
        />
        <Field label="Début" value={startDate} onChange={(e) => setStartDate(e.target.value)} hint="Ex. 2026-09-01" />
        <Field label="Fin" value={endDate} onChange={(e) => setEndDate(e.target.value)} hint="Ex. 2026-12-15" />
        {sequences.map((q, i) => (
          <Field
            key={q.key}
            label={`Séquence (${q.key})`}
            value={q.label}
            onChange={(e) => setSequences((prev) => prev.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
          />
        ))}
      </div>
      {error && <p className="text-body text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="md" loading={submitting}>
          {period ? "Enregistrer" : "Créer"}
        </Button>
        <Button type="button" size="md" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function TemplateConfigCard({ schoolId }: { schoolId: string }) {
  const { showToast } = useToast();
  const [config, setConfig] = useState<BulletinTemplateConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const school = await getSchool(schoolId);
      setConfig(school?.bulletinTemplateConfig ?? emptyConfig);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  function set<K extends keyof BulletinTemplateConfig>(key: K, value: BulletinTemplateConfig[K]) {
    setConfig((c) => (c ? { ...c, [key]: value } : c));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSubmitting(true);
    try {
      await updateBulletinTemplateConfig({ schoolId, bulletinTemplateConfig: config });
      showToast({ message: "Gabarit de bulletin mis à jour.", tone: "success" });
    } catch (err) {
      showToast({ message: classifyCallableError(err).message, tone: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Gabarit de bulletin</p>
      <p className="mt-1 text-caption text-neutral-500">
        Sans redéploiement de code — appliqué au calcul et à la mise en page du prochain bulletin généré.
      </p>

      {loading && <SkeletonList count={4} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}

      {!loading && config && (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label className="text-body font-medium text-neutral-800" htmlFor="scope">
                Portée du bulletin
              </label>
              <select
                id="scope"
                value={config.bulletinScope}
                onChange={(e) => set("bulletinScope", e.target.value as BulletinTemplateConfig["bulletinScope"])}
                className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <option value="trimestriel">Trimestriel</option>
                <option value="annuel">Annuel</option>
              </select>
            </div>
            <Field
              label="Seuil de réussite"
              type="number"
              inputMode="numeric"
              value={config.seuilReussite}
              onChange={(e) => set("seuilReussite", Number(e.target.value))}
              hint="Note à partir de laquelle un élève compte dans le taux de réussite"
            />
          </div>

          <StringListEditor
            label="Séquences par période (liste générale)"
            hint="Utilisée seulement pour les périodes qui n'ont pas leurs propres séquences."
            value={config.sequencesParPeriode}
            onChange={(v) => set("sequencesParPeriode", v)}
          />

          <Toggle
            label="Regrouper les matières par domaine (gabarit primaire)"
            checked={config.regroupementParDomaine}
            onChange={(v) => set("regroupementParDomaine", v)}
          />

          <DomainesEditor value={config.domaines} onChange={(v) => set("domaines", v)} />

          <AppreciationEditor value={config.seuilsAppreciation} onChange={(v) => set("seuilsAppreciation", v)} />

          <StringListEditor
            label="Champs de discipline"
            hint="Compteurs (nombre) ou avertissement/blâme (Oui/Non) saisis par élève avant génération du bulletin."
            value={config.champsDiscipline}
            onChange={(v) => set("champsDiscipline", v)}
          />

          <StringListEditor
            label="Mentions de travail"
            hint='Affiché uniquement sur le gabarit "primaire".'
            value={config.mentionsTravail}
            onChange={(v) => set("mentionsTravail", v)}
          />

          <StringListEditor
            label="Décisions du conseil de classe"
            value={config.decisionsConseilClasse}
            onChange={(v) => set("decisionsConseilClasse", v)}
          />

          <Button type="submit" loading={submitting} className="sm:w-auto">
            Enregistrer le gabarit
          </Button>
        </form>
      )}
    </Card>
  );
}

function DomainesEditor({
  value,
  onChange,
}: {
  value: BulletinTemplateConfig["domaines"];
  onChange: (v: BulletinTemplateConfig["domaines"]) => void;
}) {
  function addRow() {
    onChange([...value, { key: "", label: "" }]);
  }
  function updateRow(i: number, patch: Partial<{ key: string; label: string }>) {
    onChange(value.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeRow(i: number) {
    onChange(value.filter((_, idx) => idx !== i));
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-body font-medium text-neutral-800">Domaines</p>
      <p className="text-caption text-neutral-500">
        Libellés d'affichage — le regroupement réel suit le champ « domaine » de chaque matière.
      </p>
      {value.map((row, i) => (
        <div key={i} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Clé" value={row.key} onChange={(e) => updateRow(i, { key: e.target.value })} />
          <Field label="Libellé" value={row.label} onChange={(e) => updateRow(i, { label: e.target.value })} />
          <Button type="button" variant="secondary" aria-label="Supprimer ce domaine" onClick={() => removeRow(i)}>
            <TrashIcon className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={addRow} className="w-fit">
        <PlusIcon className="h-4 w-4" />
        Ajouter un domaine
      </Button>
    </div>
  );
}

function AppreciationEditor({
  value,
  onChange,
}: {
  value: BulletinTemplateConfig["seuilsAppreciation"];
  onChange: (v: BulletinTemplateConfig["seuilsAppreciation"]) => void;
}) {
  function addRow() {
    onChange([...value, { min: 0, label: "" }]);
  }
  function updateRow(i: number, patch: Partial<{ min: number; label: string }>) {
    onChange(value.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }
  function removeRow(i: number) {
    onChange(value.filter((_, idx) => idx !== i));
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-body font-medium text-neutral-800">Appréciation qualitative</p>
      <p className="text-caption text-neutral-500">Laisser vide pour désactiver (typique en secondaire).</p>
      {value.map((row, i) => (
        <div key={i} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Field
            label="Seuil minimum"
            type="number"
            inputMode="numeric"
            value={row.min}
            onChange={(e) => updateRow(i, { min: Number(e.target.value) })}
          />
          <Field label="Libellé" value={row.label} onChange={(e) => updateRow(i, { label: e.target.value })} />
          <Button type="button" variant="secondary" aria-label="Supprimer ce seuil" onClick={() => removeRow(i)}>
            <TrashIcon className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={addRow} className="w-fit">
        <PlusIcon className="h-4 w-4" />
        Ajouter un seuil
      </Button>
    </div>
  );
}

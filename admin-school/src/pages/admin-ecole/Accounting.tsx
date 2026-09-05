import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  Field,
  PlusIcon,
  SkeletonList,
  classifyCallableError,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenAccountingEntries, listenSalaryPayments, listenStaff, listenTeachers } from "../../lib/firestore";
import {
  addAccountingEntry,
  generateFinancialReport,
  recordSalaryPayment,
  setStaffSalary,
  type FinancialReport,
} from "../../lib/callables";
import type { AccountingEntry, SalaryPayment, Staff, Teacher } from "../../lib/types";

export function Accounting() {
  const { schoolId } = useAuth();
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [salaryPayments, setSalaryPayments] = useState<SalaryPayment[]>([]);
  const [entries, setEntries] = useState<AccountingEntry[] | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  useEffect(() => {
    if (!schoolId) return;
    return listenStaff(schoolId, setStaff, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenSalaryPayments(schoolId, setSalaryPayments, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenAccountingEntries(schoolId, setEntries, () => {});
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return listenTeachers(schoolId, setTeachers, () => {});
  }, [schoolId]);

  if (!schoolId) return null;

  return (
    <div className="flex flex-col gap-4 pb-10">
      <div>
        <p className="text-title text-neutral-900">Comptabilité</p>
        <p className="text-body text-neutral-500">Personnel, salaires, recettes et dépenses.</p>
      </div>

      <StaffCard schoolId={schoolId} staff={staff} salaryPayments={salaryPayments} teachers={teachers} />
      <EntriesCard schoolId={schoolId} entries={entries} />
      <ReportCard schoolId={schoolId} />
    </div>
  );
}

function StaffCard({
  schoolId,
  staff,
  salaryPayments,
  teachers,
}: {
  schoolId: string;
  staff: Staff[] | null;
  salaryPayments: SalaryPayment[];
  teachers: Teacher[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [payingStaffId, setPayingStaffId] = useState<string | null>(null);

  const loading = staff === null;

  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-title text-neutral-900">Personnel</p>
        {!formOpen && (
          <Button variant="secondary" onClick={() => setFormOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Ajouter
          </Button>
        )}
      </div>

      {formOpen && (
        <StaffForm schoolId={schoolId} teachers={teachers} onDone={() => setFormOpen(false)} onCancel={() => setFormOpen(false)} />
      )}

      {loading && <SkeletonList count={3} />}
      {!loading && staff.length === 0 && !formOpen && (
        <p className="mt-3 text-body text-neutral-500">Aucun membre du personnel enregistré.</p>
      )}

      <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
        {staff?.map((s) => {
          const lastPayment = salaryPayments.find((p) => p.staffId === s.id);
          return (
            <li key={s.id} className="py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-body font-medium text-neutral-900">
                    {s.nom} {s.prenom}
                  </p>
                  <p className="text-caption text-neutral-500">
                    {s.fonction} · {s.salaryAmount.toLocaleString("fr-FR")} FCFA
                    {lastPayment ? ` · dernier versement ${lastPayment.month}` : ""}
                  </p>
                </div>
                <Button size="md" variant="secondary" onClick={() => setPayingStaffId(payingStaffId === s.id ? null : s.id)}>
                  Verser un salaire
                </Button>
              </div>
              {payingStaffId === s.id && (
                <SalaryPaymentForm schoolId={schoolId} staffId={s.id} onDone={() => setPayingStaffId(null)} />
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function StaffForm({
  schoolId,
  teachers,
  onDone,
  onCancel,
}: {
  schoolId: string;
  teachers: Teacher[];
  onDone: () => void;
  onCancel: () => void;
}) {
  const { showToast } = useToast();
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [fonction, setFonction] = useState("");
  const [linkedTeacherId, setLinkedTeacherId] = useState("");
  const [salaryAmount, setSalaryAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await setStaffSalary({
        schoolId,
        nom,
        prenom,
        fonction,
        linkedTeacherId: linkedTeacherId || undefined,
        salaryAmount: Number(salaryAmount) || 0,
      });
      showToast({ message: "Membre du personnel ajouté.", tone: "success" });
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
        <Field label="Nom" required value={nom} onChange={(e) => setNom(e.target.value)} />
        <Field label="Prénom" required value={prenom} onChange={(e) => setPrenom(e.target.value)} />
        <Field label="Fonction" required value={fonction} onChange={(e) => setFonction(e.target.value)} />
        <Field
          label="Salaire (FCFA)"
          type="number"
          inputMode="numeric"
          required
          min={0}
          value={salaryAmount}
          onChange={(e) => setSalaryAmount(e.target.value)}
        />
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label className="text-body font-medium text-neutral-800" htmlFor="linkedTeacher">
            Compte enseignant lié (optionnel)
          </label>
          <select
            id="linkedTeacher"
            value={linkedTeacherId}
            onChange={(e) => setLinkedTeacherId(e.target.value)}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="">Aucun</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom} {t.prenom}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && <p className="text-body text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="md" loading={submitting}>
          Ajouter
        </Button>
        <Button type="button" size="md" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function SalaryPaymentForm({ schoolId, staffId, onDone }: { schoolId: string; staffId: string; onDone: () => void }) {
  const { showToast } = useToast();
  const [month, setMonth] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await recordSalaryPayment({ schoolId, staffId, month, amount: Number(amount) || 0 });
      showToast({ message: "Salaire enregistré.", tone: "success" });
      onDone();
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3 rounded border border-neutral-200 p-3 sm:flex-row sm:items-end">
      <Field label="Mois" required placeholder="2026-09" value={month} onChange={(e) => setMonth(e.target.value)} />
      <Field
        label="Montant (FCFA)"
        type="number"
        inputMode="numeric"
        required
        min={0}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      {error && <p className="text-body text-danger-600 sm:col-span-2">{error}</p>}
      <Button type="submit" size="md" loading={submitting}>
        Enregistrer
      </Button>
    </form>
  );
}

function EntriesCard({ schoolId, entries }: { schoolId: string; entries: AccountingEntry[] | null }) {
  const [formOpen, setFormOpen] = useState(false);

  const loading = entries === null;

  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-title text-neutral-900">Écritures comptables</p>
        {!formOpen && (
          <Button variant="secondary" onClick={() => setFormOpen(true)}>
            <PlusIcon className="h-4 w-4" />
            Ajouter
          </Button>
        )}
      </div>

      {formOpen && <EntryForm schoolId={schoolId} onDone={() => setFormOpen(false)} onCancel={() => setFormOpen(false)} />}

      {loading && <SkeletonList count={3} />}
      {!loading && entries.length === 0 && !formOpen && (
        <p className="mt-3 text-body text-neutral-500">Aucune écriture enregistrée.</p>
      )}

      {!loading && entries.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
          {entries.slice(0, 20).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-body text-neutral-900">{e.category}</p>
                <p className="text-caption text-neutral-500">
                  {e.date.toDate().toLocaleDateString("fr-FR")} {e.description ? `· ${e.description}` : ""}
                </p>
              </div>
              <Badge tone={e.type === "recette" ? "success" : "danger"}>
                {e.type === "recette" ? "+" : "−"} {e.amount.toLocaleString("fr-FR")} FCFA
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function EntryForm({ schoolId, onDone, onCancel }: { schoolId: string; onDone: () => void; onCancel: () => void }) {
  const { showToast } = useToast();
  const [type, setType] = useState<"recette" | "depense">("depense");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await addAccountingEntry({
        schoolId,
        type,
        category,
        amount: Number(amount) || 0,
        description: description || undefined,
        date: date || undefined,
      });
      showToast({ message: "Écriture ajoutée.", tone: "success" });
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
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="entry-type">
            Type
          </label>
          <select
            id="entry-type"
            value={type}
            onChange={(e) => setType(e.target.value as "recette" | "depense")}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="depense">Dépense</option>
            <option value="recette">Recette</option>
          </select>
        </div>
        <Field label="Catégorie" required value={category} onChange={(e) => setCategory(e.target.value)} />
        <Field
          label="Montant (FCFA)"
          type="number"
          inputMode="numeric"
          required
          min={0}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Field label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="sm:col-span-2">
          <Field label="Description (optionnel)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-body text-danger-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="md" loading={submitting}>
          Ajouter
        </Button>
        <Button type="button" size="md" variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function ReportCard({ schoolId }: { schoolId: string }) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<FinancialReport | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data } = await generateFinancialReport({ schoolId, startDate, endDate });
      setReport(data);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <p className="text-title text-neutral-900">Rapport financier</p>
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field label="Du" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Field label="Au" type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        <Button type="submit" loading={loading}>
          Générer
        </Button>
      </form>
      {error && <p className="mt-2 text-body text-danger-600">{error}</p>}

      {report && (
        <div className="mt-6 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div>
              <p className="text-caption text-neutral-500">Recettes</p>
              <p className="text-title text-success-700">{report.totalRecettes.toLocaleString("fr-FR")} FCFA</p>
            </div>
            <div>
              <p className="text-caption text-neutral-500">Dépenses</p>
              <p className="text-title text-danger-600">{report.totalDepenses.toLocaleString("fr-FR")} FCFA</p>
            </div>
            <div>
              <p className="text-caption text-neutral-500">Solde</p>
              <p className="text-title text-neutral-900">{report.solde.toLocaleString("fr-FR")} FCFA</p>
            </div>
          </div>
          {Object.keys(report.byCategory).length > 0 && (
            <div className="overflow-x-auto rounded border border-neutral-200">
              <table className="w-full text-left text-body">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-caption uppercase text-neutral-500">
                  <tr>
                    <th className="px-3 py-2">Catégorie</th>
                    <th className="px-3 py-2">Recettes</th>
                    <th className="px-3 py-2">Dépenses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {Object.entries(report.byCategory).map(([cat, v]) => (
                    <tr key={cat}>
                      <td className="px-3 py-2 text-neutral-900">{cat}</td>
                      <td className="px-3 py-2 text-success-700">{v.recettes.toLocaleString("fr-FR")}</td>
                      <td className="px-3 py-2 text-danger-600">{v.depenses.toLocaleString("fr-FR")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

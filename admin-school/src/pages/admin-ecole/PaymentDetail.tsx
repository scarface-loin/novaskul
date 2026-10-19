import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Button,
  Card,
  ChevronLeftIcon,
  ErrorBanner,
  Field,
  SkeletonList,
  classifyCallableError,
  previewBase64Pdf,
  useToast,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import {
  getStudentStatement,
  recordPayment,
  type PaymentMethod,
  type StudentStatement,
} from "../../lib/callables";

const methods: { value: PaymentMethod; label: string }[] = [
  { value: "especes", label: "Espèces" },
  { value: "mtn_momo", label: "MTN MoMo" },
  { value: "orange_money", label: "Orange Money" },
  { value: "virement", label: "Virement" },
];

/** Enregistrement d'un paiement (section 7.2) : le reçu PDF revient dans la même réponse. */
export function PaymentDetail() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const { showToast } = useToast();

  const [statement, setStatement] = useState<StudentStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [installmentLabel, setInstallmentLabel] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("especes");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function load() {
    if (!schoolId || !studentId) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await getStudentStatement({ schoolId, studentId });
      setStatement(data);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, studentId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !studentId) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const { data } = await recordPayment({
        schoolId,
        studentId,
        amount: Number(amount),
        installmentLabel: installmentLabel || undefined,
        paymentMethod: method,
      });
      showToast({ message: `Paiement enregistré — reçu ${data.receiptNumber}.`, tone: "success" });
      previewBase64Pdf(data.receipt.pdfBase64);
      setAmount("");
      setInstallmentLabel("");
      await load();
    } catch (err) {
      setFormError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        onClick={() => navigate("/paiements")}
        className="inline-flex w-fit items-center gap-1 text-body text-neutral-600 hover:text-neutral-900"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        Impayés
      </button>

      {loading && <SkeletonList count={2} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}

      {!loading && statement && (
        <>
          <Card>
            <p className="text-title-lg text-neutral-900">
              {statement.student.nom} {statement.student.prenom}
            </p>
            <p className="text-caption text-neutral-500">{statement.student.matricule}</p>
            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <div>
                <dt className="text-caption text-neutral-500">Pension</dt>
                <dd className="text-body text-neutral-900">{statement.tuitionAmount.toLocaleString("fr-FR")} FCFA</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Payé</dt>
                <dd className="text-body text-success-700">{statement.totalPaid.toLocaleString("fr-FR")} FCFA</dd>
              </div>
              <div>
                <dt className="text-caption text-neutral-500">Solde dû</dt>
                <dd className="text-body font-semibold text-danger-600">{statement.balanceDue.toLocaleString("fr-FR")} FCFA</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Enregistrer un paiement</p>
            <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Montant (FCFA)"
                  type="number"
                  inputMode="numeric"
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <Field
                  label="Échéance (optionnel)"
                  value={installmentLabel}
                  onChange={(e) => setInstallmentLabel(e.target.value)}
                  hint="Ex. Tranche 2"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-body font-medium text-neutral-800" htmlFor="method">
                  Moyen de paiement
                </label>
                <select
                  id="method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  {methods.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              {formError && <p className="text-body text-danger-600">{formError}</p>}
              <Button type="submit" loading={submitting} className="sm:w-auto">
                Enregistrer le paiement
              </Button>
            </form>
          </Card>

          <Card>
            <p className="text-title text-neutral-900">Historique</p>
            {statement.payments.length === 0 ? (
              <p className="mt-2 text-body text-neutral-500">Aucun paiement enregistré.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
                {statement.payments.map((p) => (
                  <li key={p.paymentId} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <p className="text-body text-neutral-900">{p.amount.toLocaleString("fr-FR")} FCFA</p>
                      <p className="text-caption text-neutral-500">
                        {p.receiptNumber} · {new Date(p.paidAt).toLocaleDateString("fr-FR")}
                      </p>
                    </div>
                    <span
                      className="text-caption text-neutral-300"
                      title="Les reçus passés ne sont pas stockés (PDF éphémère, section 9) — seul le paiement qui vient d'être enregistré peut être retéléchargé"
                    >
                      Reçu non regénérable
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

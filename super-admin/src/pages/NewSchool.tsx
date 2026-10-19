import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button, Card, CheckIcon, Field, classifyCallableError } from "@nova-school/ui";
import {
  createSchool,
  updateLead,
  type CreateSchoolInput,
  type CreateSchoolResult,
  type SchoolType,
} from "../lib/callables";

const emptyForm: CreateSchoolInput = {
  name: "",
  type: "primaire",
  code: "",
  address: "",
  phone: "",
  maxStudents: 200,
  academicYear: "2026-2027",
  adminEmail: "",
  adminPassword: "",
  ministryHeader: {
    ministere_fr: "",
    ministere_en: "",
    sigle: "",
    delegationRegionale_fr: "",
    delegationRegionale_en: "",
    delegationDepartementale_fr: "",
    delegationDepartementale_en: "",
  },
};

/** État de navigation posé par la page Prospects (« Créer l'établissement »). */
interface NewSchoolLocationState {
  prefill?: Partial<CreateSchoolInput>;
  leadId?: string;
}

export function NewSchool() {
  const navigate = useNavigate();
  const locationState = useLocation().state as NewSchoolLocationState | null;
  const leadId = locationState?.leadId;
  const [form, setForm] = useState<CreateSchoolInput>(() => ({ ...emptyForm, ...locationState?.prefill }));
  const [leadWarning, setLeadWarning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreateSchoolResult | null>(null);

  function setField<K extends keyof CreateSchoolInput>(key: K, value: CreateSchoolInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setHeaderField(key: string, value: string) {
    setForm((f) => ({ ...f, ministryHeader: { ...f.ministryHeader, [key]: value } }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload: CreateSchoolInput = { ...form };
      if (!payload.adminPassword) delete payload.adminPassword;
      const { data } = await createSchool(payload);
      // Le mot de passe temporaire s'affiche tout de suite : il ne doit jamais dépendre de
      // la mise à jour du prospect, qui suit sans être attendue.
      setResult(data);
      if (leadId) {
        updateLead({ leadId, status: "converti", convertedSchoolId: data.schoolId }).catch((err) => {
          console.warn("Prospect non marqué comme converti", err);
          setLeadWarning(true);
        });
      }
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
          <CheckIcon className="h-6 w-6" />
        </div>
        <p className="mt-4 text-title text-neutral-900">Établissement créé</p>
        <p className="mt-1 text-body text-neutral-600">
          Compte admin : <strong>{result.adminEmail}</strong>
        </p>
        {result.temporaryPassword && (
          <div className="mt-4 rounded border border-warning-200 bg-warning-50 p-lg text-left">
            <p className="text-caption font-medium text-warning-700">
              Mot de passe temporaire — à communiquer maintenant, il ne sera plus jamais affiché :
            </p>
            <p className="mt-1 select-all font-mono text-title text-neutral-900">{result.temporaryPassword}</p>
          </div>
        )}
        {leadWarning && (
          <p className="mt-4 text-caption font-medium text-warning-700">
            Le prospect n'a pas pu être marqué comme converti.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="secondary" onClick={() => navigate("/etablissements")}>
            Retour à la liste
          </Button>
          <Button onClick={() => navigate(`/etablissements/${result.schoolId}`)}>Voir l'établissement</Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 lg:pb-6">
      <section className="flex flex-col gap-4">
        <h2 className="text-title text-neutral-900">Identité de l'établissement</h2>
        <Field label="Nom" required value={form.name} onChange={(e) => setField("name", e.target.value)} />
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-body font-medium text-neutral-800" htmlFor="type">
              Type
            </label>
            <select
              id="type"
              value={form.type}
              onChange={(e) => setField("type", e.target.value as SchoolType)}
              className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <option value="primaire">Primaire</option>
              <option value="secondaire">Secondaire</option>
              <option value="superieur">Supérieur</option>
            </select>
          </div>
          <Field label="Code" required value={form.code} onChange={(e) => setField("code", e.target.value)} hint="Ex. LBD" />
        </div>
        <Field label="Adresse" value={form.address} onChange={(e) => setField("address", e.target.value)} />
        <Field
          label="Téléphone"
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={(e) => setField("phone", e.target.value)}
        />
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Quota d'élèves"
            type="number"
            inputMode="numeric"
            required
            value={form.maxStudents}
            onChange={(e) => setField("maxStudents", Number(e.target.value))}
          />
          <Field
            label="Année académique"
            required
            value={form.academicYear}
            onChange={(e) => setField("academicYear", e.target.value)}
            hint="Ex. 2026-2027"
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-title text-neutral-900">Compte administrateur</h2>
        <Field
          label="Email de l'admin école"
          type="email"
          required
          value={form.adminEmail}
          onChange={(e) => setField("adminEmail", e.target.value)}
        />
        <Field
          label="Mot de passe"
          type="password"
          value={form.adminPassword}
          onChange={(e) => setField("adminPassword", e.target.value)}
          hint="Laisser vide pour générer un mot de passe temporaire automatiquement"
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-title text-neutral-900">En-tête officiel (bulletins/reçus)</h2>
        <p className="text-caption text-neutral-500">
          Dépend de la localisation géographique de l'établissement — nécessaire pour un en-tête complet.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Ministère (FR)"
            value={form.ministryHeader?.ministere_fr}
            onChange={(e) => setHeaderField("ministere_fr", e.target.value)}
          />
          <Field
            label="Ministère (EN)"
            value={form.ministryHeader?.ministere_en}
            onChange={(e) => setHeaderField("ministere_en", e.target.value)}
          />
          <Field label="Sigle" value={form.ministryHeader?.sigle} onChange={(e) => setHeaderField("sigle", e.target.value)} />
          <Field
            label="Délégation régionale (FR)"
            value={form.ministryHeader?.delegationRegionale_fr}
            onChange={(e) => setHeaderField("delegationRegionale_fr", e.target.value)}
          />
          <Field
            label="Délégation régionale (EN)"
            value={form.ministryHeader?.delegationRegionale_en}
            onChange={(e) => setHeaderField("delegationRegionale_en", e.target.value)}
          />
          <Field
            label="Délégation départementale (FR)"
            value={form.ministryHeader?.delegationDepartementale_fr}
            onChange={(e) => setHeaderField("delegationDepartementale_fr", e.target.value)}
          />
          <Field
            label="Délégation départementale (EN)"
            value={form.ministryHeader?.delegationDepartementale_en}
            onChange={(e) => setHeaderField("delegationDepartementale_en", e.target.value)}
          />
        </div>
      </section>

      {error && <p className="text-body text-danger-600">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <Button type="submit" fullWidth loading={submitting} className="lg:w-auto">
          Créer l'établissement
        </Button>
      </div>
    </form>
  );
}

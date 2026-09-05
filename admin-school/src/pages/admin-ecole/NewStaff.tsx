import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, CheckIcon, EmptyState, Field, UsersIcon, classifyCallableError } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenSchool } from "../../lib/firestore";
import { createStaffAccount, type CreateStaffAccountInput } from "../../lib/callables";
import type { School } from "../../lib/types";

const ROLE_LABELS: Record<CreateStaffAccountInput["role"], string> = {
  censeur: "Censeur",
  surveillant_general: "Surveillant général",
};

/** Réservée à admin_ecole (le proviseur) - dans la hiérarchie réelle, c'est lui qui nomme
 * censeur et surveillant général, jamais l'inverse (cf. createStaffAccount.js côté backend). */
export function NewStaff() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();

  const [schoolType, setSchoolType] = useState<School["type"] | null>(null);
  const [role, setRole] = useState<CreateStaffAccountInput["role"]>("censeur");
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ staffId: string; role: string; email: string; temporaryPassword?: string } | null>(
    null
  );

  useEffect(() => {
    if (!schoolId) return;
    return listenSchool(schoolId, (school) => setSchoolType(school?.type ?? null), () => {});
  }, [schoolId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    setSubmitting(true);
    try {
      const { data } = await createStaffAccount({
        schoolId,
        role,
        nom,
        prenom,
        telephone: telephone || undefined,
        email,
        password: password || undefined,
      });
      setResult(data);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  // Censeur et surveillant général sont des postes secondaire/lycée (MINESEC) - inexistants au
  // primaire (structure MINEDUB), cf. createStaffAccount.js côté fonctions.
  if (schoolType === "primaire") {
    return (
      <EmptyState
        icon={<UsersIcon className="h-10 w-10" />}
        title="Non applicable au primaire"
        description="Un établissement primaire n'a pas de censeur ni de surveillant général : le directeur/la directrice (ce compte) et les enseignants suffisent."
      />
    );
  }

  if (result) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-100 text-success-700">
          <CheckIcon className="h-6 w-6" />
        </div>
        <p className="mt-4 text-title text-neutral-900">{ROLE_LABELS[result.role as CreateStaffAccountInput["role"]]} créé(e)</p>
        <p className="mt-1 text-body text-neutral-600">
          Compte : <strong>{result.email}</strong>
        </p>
        {result.temporaryPassword && (
          <div className="mt-4 rounded border border-warning-200 bg-warning-50 p-lg text-left">
            <p className="text-caption font-medium text-warning-700">
              Mot de passe temporaire — à communiquer maintenant, il ne sera plus jamais affiché :
            </p>
            <p className="mt-1 select-all font-mono text-title text-neutral-900">{result.temporaryPassword}</p>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button variant="secondary" onClick={() => navigate("/tableau-de-bord")}>
            Retour au tableau de bord
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 lg:pb-6">
      <section className="flex flex-col gap-4">
        <h2 className="text-title text-neutral-900">Nouveau membre du personnel d'encadrement</h2>
        <div className="flex flex-col gap-1">
          <label className="text-body font-medium text-neutral-800" htmlFor="staff-role">
            Rôle
          </label>
          <select
            id="staff-role"
            value={role}
            onChange={(e) => setRole(e.target.value as CreateStaffAccountInput["role"])}
            className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="censeur">Censeur — mêmes droits que le proviseur, sauf la finance</option>
            <option value="surveillant_general">Surveillant général — contrôle des présences/absences</option>
          </select>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nom" required value={nom} onChange={(e) => setNom(e.target.value)} />
          <Field label="Prénom" required value={prenom} onChange={(e) => setPrenom(e.target.value)} />
          <Field
            label="Téléphone"
            type="tel"
            inputMode="tel"
            value={telephone}
            onChange={(e) => setTelephone(e.target.value)}
          />
          <Field label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <Field
          label="Mot de passe"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="Laisser vide pour générer un mot de passe temporaire automatiquement"
        />
      </section>

      {error && <p className="text-body text-danger-600">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <Button type="submit" fullWidth loading={submitting} className="lg:w-auto">
          Créer le compte
        </Button>
      </div>
    </form>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, CheckIcon, Field, classifyCallableError } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenClasses } from "../../lib/firestore";
import { createTeacherAccount } from "../../lib/callables";
import { AssignmentsEditor, type AssignmentRow } from "../../components/AssignmentsEditor";
import type { SchoolClass } from "../../lib/types";

export function NewTeacher() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();

  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ teacherId: string; email: string; temporaryPassword?: string } | null>(
    null
  );

  useEffect(() => {
    if (!schoolId) return;
    return listenClasses(schoolId, setClasses, () => {});
  }, [schoolId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    setSubmitting(true);
    try {
      const { data } = await createTeacherAccount({
        schoolId,
        nom,
        prenom,
        telephone: telephone || undefined,
        email,
        password: password || undefined,
        assignments,
      });
      setResult(data);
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
        <p className="mt-4 text-title text-neutral-900">Enseignant créé</p>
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
          <Button variant="secondary" onClick={() => navigate("/enseignants")}>
            Retour à la liste
          </Button>
          <Button onClick={() => navigate(`/enseignants/${result.teacherId}`)}>Voir la fiche</Button>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-2xl flex-col gap-6 pb-24 lg:pb-6">
      <section className="flex flex-col gap-4">
        <h2 className="text-title text-neutral-900">Identité</h2>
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

      {schoolId && (
        <section className="flex flex-col gap-4">
          <h2 className="text-title text-neutral-900">Affectations</h2>
          <AssignmentsEditor schoolId={schoolId} classes={classes} value={assignments} onChange={setAssignments} />
        </section>
      )}

      {error && <p className="text-body text-danger-600">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white p-lg lg:static lg:border-0 lg:bg-transparent lg:p-0">
        <Button type="submit" fullWidth loading={submitting} className="lg:w-auto">
          Créer l'enseignant
        </Button>
      </div>
    </form>
  );
}

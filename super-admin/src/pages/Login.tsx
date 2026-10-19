import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Button, Field, Logo, LogoMark, classifyAuthError } from "@nova-school/ui";
import { useAuth } from "../lib/auth";

export function Login() {
  const { user, loading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/tableau-de-bord" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(classifyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-stretch bg-white">
      {/* Panneau de marque — décoratif, masqué sur mobile pour garder le formulaire immédiat. */}
      <div className="bg-brand-hero relative hidden w-[44%] flex-col justify-between overflow-hidden p-2xl text-white lg:flex">
        <Logo size={34} tone="dark" />
        <LogoMark size={340} className="pointer-events-none absolute -bottom-20 -right-16 opacity-[0.10]" />
        <div className="relative">
          <p className="text-[2.5rem] font-semibold leading-[1.1] tracking-tight">
            Les écoles Novaskul,
            <br />
            <span className="text-brand-300">en un coup d'œil.</span>
          </p>
          <p className="mt-4 max-w-[40ch] text-body text-brand-100/85">
            Établissements, quotas, comptes administrateurs et demandes de démo du site vitrine.
          </p>
        </div>
        <p className="relative text-caption text-brand-100/70">Console super-admin · novaskul.com</p>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-2xl">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo size={34} />
          </div>
          <h1 className="text-title-lg text-neutral-900">Connexion</h1>
          <p className="mt-1 text-body text-neutral-500">Réservé à l'équipe Novaskul.</p>

          <div className="mt-6 flex flex-col gap-4">
            <Field
              label="Email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Field
              label="Mot de passe"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-danger-50 px-3 py-2 text-body text-danger-700">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth className="mt-6" loading={submitting}>
            Se connecter
          </Button>
        </form>
      </div>
    </div>
  );
}

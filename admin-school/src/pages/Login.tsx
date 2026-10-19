import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Button, Field, NovaMark, classifyAuthError } from "@nova-school/ui";
import { useAuth } from "../lib/auth";

export function Login() {
  const { user, loading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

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
    <div className="flex min-h-screen items-stretch bg-neutral-50">
      {/* Panneau de marque — décoratif, masqué sur mobile pour garder le formulaire immédiat. */}
      <div className="bg-nova-aurora relative hidden w-[42%] flex-col justify-between overflow-hidden p-2xl text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-accent-300">
            <NovaMark className="h-6 w-6" />
          </span>
          <p className="text-title-lg">Nova School</p>
        </div>
        <div>
          <p className="text-display leading-tight">
            La gestion de votre établissement, <span className="text-nova-gradient">simplifiée</span>.
          </p>
          <p className="mt-3 max-w-[38ch] text-body text-brand-100/80">
            Élèves, paiements, notes et bulletins réunis dans un seul espace, pensé pour aller vite au quotidien.
          </p>
        </div>
        <p className="text-caption text-brand-200/60">Espace établissement</p>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-2xl">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <NovaMark className="h-6 w-6" />
            </span>
            <div>
              <p className="text-title-lg text-neutral-900">Nova School</p>
              <p className="text-caption text-neutral-500">Espace établissement</p>
            </div>
          </div>
          <p className="hidden text-title-lg text-neutral-900 lg:block">Connexion</p>
          <p className="mt-1 hidden text-body text-neutral-500 lg:block">Accédez à votre espace établissement.</p>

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

          {error && <p className="mt-4 text-body text-danger-600">{error}</p>}

          <Button type="submit" variant="gradient" fullWidth className="mt-6" loading={submitting}>
            Se connecter
          </Button>
        </form>
      </div>
    </div>
  );
}

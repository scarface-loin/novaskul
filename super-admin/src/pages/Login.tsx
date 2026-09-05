import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { Button, Field, classifyAuthError } from "@nova-school/ui";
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
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-lg border border-neutral-200 bg-white p-2xl shadow-sm">
        <p className="text-display text-neutral-900">Nova School</p>
        <p className="mt-1 text-body text-neutral-500">Espace Superadmin</p>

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

        <Button type="submit" fullWidth className="mt-6" loading={submitting}>
          Se connecter
        </Button>
      </form>
    </div>
  );
}

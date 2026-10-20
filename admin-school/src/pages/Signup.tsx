import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { sendEmailVerification } from "firebase/auth";
import { Button, Field, Logo, LogoMark, classifyCallableError } from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { auth } from "../lib/firebase";
import { signupSchool, type SignupSchoolInput } from "../lib/callables";

type FieldName = "schoolName" | "type" | "city" | "adminName" | "phone" | "email" | "password" | "consent";

const MESSAGES: Record<FieldName, Partial<Record<string, string>>> = {
  schoolName: { required: "Indiquez le nom de l'établissement.", too_short: "Nom trop court.", too_long: "Nom trop long (120 caractères au plus)." },
  type: { required: "Choisissez le type d'établissement.", invalid: "Choisissez le type d'établissement." },
  city: { required: "Indiquez la ville.", too_short: "Nom de ville trop court.", too_long: "Nom de ville trop long." },
  adminName: { required: "Indiquez votre nom.", too_short: "Nom trop court.", too_long: "Nom trop long." },
  phone: { required: "Indiquez un numéro de téléphone.", invalid: "Numéro invalide. Exemple : 6 99 12 34 56." },
  email: {
    required: "Indiquez votre e-mail.",
    invalid: "Adresse e-mail invalide.",
    too_long: "Adresse trop longue.",
    exists: "Un compte existe déjà avec cet e-mail : connectez-vous.",
  },
  password: { required: "Choisissez un mot de passe.", too_short: "8 caractères au moins.", too_long: "128 caractères au plus." },
  consent: { required: "Acceptez les conditions pour continuer." },
};

const FIELD_ORDER: FieldName[] = ["schoolName", "type", "city", "adminName", "phone", "email", "password", "consent"];

/**
 * Inscription en ligne, sans demande préalable : palier gratuit Découverte (50 élèves au plus,
 * les 3 espaces). Crée l'établissement et le compte de la direction, connecte, puis ouvre
 * l'accueil des espaces. Les écoles plus grandes passent par une demande de démo sur le site.
 */
export function Signup() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const startedAt = useRef(performance.now());
  const [form, setForm] = useState({
    schoolName: "",
    type: "" as SignupSchoolInput["type"] | "",
    city: "",
    adminName: "",
    phone: "",
    email: "",
    password: "",
    consent: false,
    website: "",
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user && !submitting) return <Navigate to="/" replace />;

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (key in MESSAGES) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function focusFirst(fields: Partial<Record<FieldName, string>>) {
    const first = FIELD_ORDER.find((f) => fields[f]);
    if (first) document.getElementById(`signup-${first}`)?.focus();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    // Vérifications immédiates ; le serveur refait toutes les validations.
    const local: Partial<Record<FieldName, string>> = {};
    for (const name of ["schoolName", "city", "adminName", "phone", "email", "password"] as const) {
      if (form[name].trim() === "") local[name] = MESSAGES[name].required;
    }
    if (!form.type) local.type = MESSAGES.type.required;
    if (!local.password && form.password.length < 8) local.password = MESSAGES.password.too_short;
    if (!form.consent) local.consent = MESSAGES.consent.required;
    if (Object.keys(local).length > 0) {
      setErrors(local);
      focusFirst(local);
      return;
    }

    setSubmitting(true);
    try {
      await signupSchool({
        ...form,
        type: form.type as SignupSchoolInput["type"],
        elapsedMs: Math.round(performance.now() - startedAt.current),
      });
      await signIn(form.email.trim(), form.password);
      // Vérification de l'adresse : envoyée en arrière-plan, elle ne bloque pas l'accès.
      if (auth.currentUser) sendEmailVerification(auth.currentUser).catch(() => {});
      navigate("/espaces?bienvenue=1", { replace: true });
    } catch (err) {
      setSubmitting(false);
      const details = (err as { details?: { fields?: Record<string, string> } }).details;
      const fields = details?.fields ?? {};
      const mapped: Partial<Record<FieldName, string>> = {};
      for (const name of FIELD_ORDER) {
        const code = fields[name];
        if (code) mapped[name] = MESSAGES[name][code] ?? "Valeur invalide.";
      }
      if (Object.keys(mapped).length > 0) {
        setErrors(mapped);
        focusFirst(mapped);
      } else {
        setFormError(
          fields._form ? "Inscription refusée. Rechargez la page et réessayez." : classifyCallableError(err).message
        );
      }
    }
  }

  const selectClass = (hasError: boolean) =>
    [
      "min-h-touch w-full rounded border bg-white px-3 text-body text-neutral-900",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
      hasError ? "border-danger-500" : "border-neutral-300",
    ].join(" ");

  return (
    <div className="flex min-h-screen items-stretch bg-white">
      <div className="bg-brand-hero relative hidden w-[40%] flex-col justify-between overflow-hidden p-2xl text-white lg:flex">
        <Logo size={34} tone="dark" />
        <LogoMark size={320} className="pointer-events-none absolute -bottom-20 -right-16 opacity-[0.10]" />
        <div className="relative">
          <p className="text-[2.25rem] font-semibold leading-[1.1] tracking-tight">
            Gratuit jusqu'à
            <br />
            <span className="text-brand-300">50 élèves.</span>
          </p>
          <ul className="mt-6 flex flex-col gap-3 text-body text-brand-100/90">
            <li>Les 3 espaces inclus : Pédagogie, Finances, Pilotage.</li>
            <li>Sans carte bancaire, sans engagement.</li>
            <li>Votre établissement est prêt en une minute.</li>
          </ul>
        </div>
        <p className="relative text-caption text-brand-100/70">Plus de 50 élèves ? Demandez une démo sur novaskul.com.</p>
      </div>

      <div className="flex flex-1 justify-center overflow-y-auto px-4 py-2xl">
        <form onSubmit={handleSubmit} noValidate className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo size={34} />
          </div>
          <h1 className="text-title-lg text-neutral-900">Inscrire mon établissement</h1>
          <p className="mt-1 text-body text-neutral-500">Palier Découverte : gratuit jusqu'à 50 élèves, les 3 espaces inclus.</p>

          <fieldset className="mt-6 flex flex-col gap-4">
            <legend className="text-caption font-semibold uppercase tracking-wider text-neutral-400">L'établissement</legend>
            <Field
              id="signup-schoolName"
              label="Nom de l'établissement"
              required
              autoComplete="organization"
              value={form.schoolName}
              error={errors.schoolName}
              onChange={(e) => set("schoolName", e.target.value)}
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="signup-type" className="text-body font-medium text-neutral-800">
                Type d'établissement
              </label>
              <select
                id="signup-type"
                required
                value={form.type}
                aria-invalid={!!errors.type}
                aria-describedby={errors.type ? "signup-type-error" : undefined}
                onChange={(e) => set("type", e.target.value as SignupSchoolInput["type"])}
                className={selectClass(!!errors.type)}
              >
                <option value="">Choisir…</option>
                <option value="primaire">École primaire (maternelle et primaire)</option>
                <option value="secondaire">Collège ou lycée</option>
                <option value="superieur">Enseignement supérieur</option>
              </select>
              {errors.type && (
                <p id="signup-type-error" className="text-caption text-danger-600">
                  {errors.type}
                </p>
              )}
            </div>
            <Field
              id="signup-city"
              label="Ville"
              required
              autoComplete="address-level2"
              value={form.city}
              error={errors.city}
              onChange={(e) => set("city", e.target.value)}
            />
          </fieldset>

          <fieldset className="mt-8 flex flex-col gap-4">
            <legend className="text-caption font-semibold uppercase tracking-wider text-neutral-400">Votre compte</legend>
            <Field
              id="signup-adminName"
              label="Votre nom"
              required
              autoComplete="name"
              value={form.adminName}
              error={errors.adminName}
              onChange={(e) => set("adminName", e.target.value)}
            />
            <Field
              id="signup-phone"
              label="Téléphone"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              hint="Ex. 6 99 12 34 56"
              value={form.phone}
              error={errors.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
            <Field
              id="signup-email"
              label="E-mail"
              type="email"
              required
              autoComplete="email"
              hint="Votre identifiant de connexion."
              value={form.email}
              error={errors.email}
              onChange={(e) => set("email", e.target.value)}
            />
            <Field
              id="signup-password"
              label="Mot de passe"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              hint="8 caractères au moins."
              value={form.password}
              error={errors.password}
              onChange={(e) => set("password", e.target.value)}
            />
          </fieldset>

          {/* Champ piège : invisible et hors du parcours clavier, rempli seulement par les robots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="signup-website">Site web</label>
            <input
              id="signup-website"
              tabIndex={-1}
              autoComplete="off"
              value={form.website}
              onChange={(e) => set("website", e.target.value)}
            />
          </div>

          <div className="mt-6">
            <label className="flex items-start gap-3 text-body text-neutral-700">
              <input
                id="signup-consent"
                type="checkbox"
                checked={form.consent}
                aria-invalid={!!errors.consent}
                aria-describedby={errors.consent ? "signup-consent-error" : undefined}
                onChange={(e) => set("consent", e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
              />
              <span>
                J'accepte les{" "}
                <a href="/cgv" target="_blank" rel="noopener" className="font-medium text-brand-700 underline">
                  conditions générales
                </a>{" "}
                et la{" "}
                <a href="/confidentialite" target="_blank" rel="noopener" className="font-medium text-brand-700 underline">
                  politique de confidentialité
                </a>
                .
              </span>
            </label>
            {errors.consent && (
              <p id="signup-consent-error" className="mt-1 text-caption text-danger-600">
                {errors.consent}
              </p>
            )}
          </div>

          {formError && (
            <p role="alert" className="mt-4 rounded-lg bg-danger-50 px-3 py-2 text-body text-danger-700">
              {formError}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth className="mt-6" loading={submitting}>
            Créer mon établissement
          </Button>
          <p className="mt-6 text-center text-body text-neutral-600">
            Déjà inscrit ?{" "}
            <Link to="/connexion" className="font-medium text-brand-700 hover:underline">
              Se connecter
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

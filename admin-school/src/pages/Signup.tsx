import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { sendEmailVerification } from "firebase/auth";
import {
  Button,
  CheckIcon,
  ChevronLeftIcon,
  Field,
  Logo,
  LogoMark,
  classifyCallableError,
} from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { auth } from "../lib/firebase";
import { signupSchool, type SignupSchoolInput } from "../lib/callables";
import type { Enseignement, Section } from "../lib/curriculum";
import { SchoolProfileFields } from "../components/curriculum/SchoolProfileFields";

type FieldName =
  | "schoolName"
  | "type"
  | "city"
  | "adminName"
  | "phone"
  | "email"
  | "password"
  | "consent"
  | "sections"
  | "enseignements";

const MESSAGES: Record<FieldName, Partial<Record<string, string>>> = {
  schoolName: {
    required: "Indiquez le nom de l'établissement.",
    too_short: "Nom trop court.",
    too_long: "Nom trop long (120 caractères au plus).",
  },
  type: {
    required: "Choisissez le type d'établissement.",
    invalid: "Choisissez le type d'établissement.",
  },
  city: {
    required: "Indiquez la ville.",
    too_short: "Nom de ville trop court.",
    too_long: "Nom de ville trop long.",
  },
  adminName: {
    required: "Indiquez votre nom.",
    too_short: "Nom trop court.",
    too_long: "Nom trop long.",
  },
  phone: {
    required: "Indiquez un numéro de téléphone.",
    invalid: "Numéro invalide. Exemple : 6 99 12 34 56.",
  },
  email: {
    required: "Indiquez votre e-mail.",
    invalid: "Adresse e-mail invalide.",
    too_long: "Adresse trop longue.",
    exists: "Un compte existe déjà avec cet e-mail : connectez-vous.",
  },
  password: {
    required: "Choisissez un mot de passe.",
    too_short: "8 caractères au moins.",
    too_long: "128 caractères au plus.",
  },
  consent: { required: "Acceptez les conditions pour continuer." },
  sections: {
    required: "Cochez au moins une section.",
    invalid: "Cochez au moins une section.",
  },
  enseignements: {
    required: "Cochez au moins un enseignement.",
    invalid: "Cochez au moins un enseignement.",
  },
};

/**
 * Trois étapes courtes, pour que chaque écran tienne sans défiler (le panneau de marque reste
 * fixe) : l'établissement, la personne, puis les accès.
 */
const STEPS: { title: string; label: string; fields: FieldName[] }[] = [
  {
    title: "Votre établissement",
    label: "Établissement",
    fields: ["schoolName", "type", "sections", "enseignements", "city"],
  },
  { title: "Vous", label: "Vous", fields: ["adminName", "phone"] },
  {
    title: "Vos accès",
    label: "Accès",
    fields: ["email", "password", "consent"],
  },
];

type FormState = {
  schoolName: string;
  type: SignupSchoolInput["type"] | "";
  city: string;
  adminName: string;
  phone: string;
  email: string;
  password: string;
  consent: boolean;
  website: string;
  /** Profil pédagogique : sert à proposer les classes et matières par défaut. */
  sections: Section[];
  enseignements: Enseignement[];
};

/** Erreurs détectables sans le serveur, pour les champs d'une étape (le serveur revalide tout). */
function localErrors(
  form: FormState,
  fields: FieldName[],
): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  for (const name of fields) {
    if (name === "consent") {
      if (!form.consent) errors.consent = MESSAGES.consent.required;
    } else if (name === "type") {
      if (!form.type) errors.type = MESSAGES.type.required;
    } else if (name === "sections") {
      if ((form.type === "primaire" || form.type === "secondaire") && form.sections.length === 0)
        errors.sections = MESSAGES.sections.required;
    } else if (name === "enseignements") {
      if (form.type === "secondaire" && form.enseignements.length === 0)
        errors.enseignements = MESSAGES.enseignements.required;
    } else if (form[name].trim() === "") {
      errors[name] = MESSAGES[name].required;
    } else if (name === "password" && form.password.length < 8) {
      errors.password = MESSAGES.password.too_short;
    }
  }
  return errors;
}

/**
 * Inscription en ligne, sans demande préalable : palier gratuit Découverte (50 élèves au plus,
 * les 3 espaces). Crée l'établissement et le compte de la direction, connecte, puis ouvre
 * l'accueil des espaces. Les écoles plus grandes passent par une demande de démo sur le site.
 */
export function Signup() {
  const { user, loading, signIn } = useAuth();
  const navigate = useNavigate();
  const startedAt = useRef(performance.now());
  const firstStepRender = useRef(true);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>({
    schoolName: "",
    type: "",
    city: "",
    adminName: "",
    phone: "",
    email: "",
    password: "",
    consent: false,
    website: "",
    sections: ["francophone"],
    enseignements: ["general"],
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // À chaque changement d'étape, le focus va au premier champ (pas au premier affichage :
  // la page ne doit pas sauter à l'arrivée).
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    document.getElementById(`signup-${STEPS[step].fields[0]}`)?.focus();
  }, [step]);

  if (!loading && user && !submitting) return <Navigate to="/" replace />;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (key in MESSAGES) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function showErrors(found: Partial<Record<FieldName, string>>) {
    setErrors(found);
    const target = STEPS.findIndex((s) => s.fields.some((f) => found[f]));
    if (target < 0) return;
    const first = STEPS[target].fields.find((f) => found[f]);
    if (target !== step) setStep(target);
    // Même étape : le champ est déjà affiché. Autre étape : l'effet ci-dessus donne le focus
    // au premier champ, puis on le place sur le champ en erreur.
    setTimeout(() => document.getElementById(`signup-${first}`)?.focus(), 0);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const stepErrors = localErrors(form, STEPS[step].fields);
    if (Object.keys(stepErrors).length > 0) return showErrors(stepErrors);
    if (step < STEPS.length - 1) return setStep(step + 1);

    setSubmitting(true);
    try {
      const { sections, enseignements, ...rest } = form;
      await signupSchool({
        ...rest,
        ...(form.type === "primaire" || form.type === "secondaire" ? { sections } : {}),
        ...(form.type === "secondaire" ? { enseignements } : {}),
        type: form.type as SignupSchoolInput["type"],
        elapsedMs: Math.round(performance.now() - startedAt.current),
      });
      await signIn(form.email.trim(), form.password);
      // Vérification de l'adresse : envoyée en arrière-plan, elle ne bloque pas l'accès.
      if (auth.currentUser)
        sendEmailVerification(auth.currentUser).catch(() => {});
      navigate("/espaces?bienvenue=1", { replace: true });
    } catch (err) {
      setSubmitting(false);
      const fields =
        (err as { details?: { fields?: Record<string, string> } }).details
          ?.fields ?? {};
      const mapped: Partial<Record<FieldName, string>> = {};
      for (const s of STEPS) {
        for (const name of s.fields) {
          const code = fields[name];
          if (code) mapped[name] = MESSAGES[name][code] ?? "Valeur invalide.";
        }
      }
      if (Object.keys(mapped).length > 0) showErrors(mapped);
      else
        setFormError(
          fields._form
            ? "Inscription refusée. Rechargez la page et réessayez."
            : classifyCallableError(err).message,
        );
    }
  }

  const selectClass = (hasError: boolean) =>
    [
      "min-h-touch w-full rounded border bg-white px-3 text-body text-neutral-900",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
      hasError ? "border-danger-500" : "border-neutral-300",
    ].join(" ");

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    // Hauteur de l'écran, sans défilement de page : le panneau de marque reste en place.
    <div className="flex h-dvh items-stretch overflow-hidden bg-white">
      <div className="bg-brand-hero relative hidden w-[40%] flex-col justify-between overflow-hidden p-2xl text-white lg:flex">
        <Logo size={34} tone="dark" />
        <LogoMark
          size={320}
          className="pointer-events-none absolute -bottom-20 -right-16 opacity-[0.10]"
        />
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
        <p className="relative text-caption text-brand-100/70">
          Plus de 50 élèves ? Demandez une démo sur novaskul.com.
        </p>
      </div>

      {/* Le formulaire tient sur l'écran ; sur un très petit téléphone avec des messages d'erreur,
          seule cette colonne défile, jamais la page ni le panneau de marque. */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center px-4 py-6">
          <form onSubmit={handleSubmit} noValidate className="w-full max-w-md">
            <div className="mb-6 lg:hidden">
              <Logo size={30} />
            </div>

            <ol
              className="flex gap-2"
              aria-label={`Étape ${step + 1} sur ${STEPS.length}`}
            >
              {STEPS.map((s, i) => (
                <li
                  key={s.label}
                  className="flex-1"
                  aria-current={i === step ? "step" : undefined}
                >
                  <span
                    className={`block h-1.5 rounded-full ${i <= step ? "bg-brand-600" : "bg-neutral-200"}`}
                  />
                  <span
                    className={`mt-2 flex items-center gap-1 text-caption font-medium ${
                      i === step
                        ? "text-brand-800"
                        : i < step
                          ? "text-neutral-700"
                          : "text-neutral-400"
                    }`}
                  >
                    {i < step && (
                      <CheckIcon className="h-3.5 w-3.5 text-brand-600" />
                    )}
                    {s.label}
                  </span>
                </li>
              ))}
            </ol>

            <h1 className="mt-6 text-title-lg text-neutral-900 sm:mt-8">
              {current.title}
            </h1>
            <p className="mt-1 hidden text-body text-neutral-500 min-[400px]:block">
              {step === 0 &&
                "Palier Découverte : gratuit jusqu'à 50 élèves, les 3 espaces inclus."}
              {step === 1 &&
                "La personne qui gère l'établissement sur Novaskul."}
              {step === 2 &&
                "Votre e-mail sera votre identifiant de connexion."}
            </p>

            <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:gap-4">
              {step === 0 && (
                <>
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
                    <label
                      htmlFor="signup-type"
                      className="text-body font-medium text-neutral-800"
                    >
                      Type d'établissement
                    </label>
                    <select
                      id="signup-type"
                      required
                      value={form.type}
                      aria-invalid={!!errors.type}
                      aria-describedby={
                        errors.type ? "signup-type-error" : undefined
                      }
                      onChange={(e) =>
                        set("type", e.target.value as SignupSchoolInput["type"])
                      }
                      className={selectClass(!!errors.type)}
                    >
                      <option value="">Choisir…</option>
                      <option value="primaire">
                        École primaire (maternelle et primaire)
                      </option>
                      <option value="secondaire">Collège ou lycée</option>
                      <option value="superieur">Enseignement supérieur</option>
                    </select>
                    {errors.type && (
                      <p
                        id="signup-type-error"
                        className="text-caption text-danger-600"
                      >
                        {errors.type}
                      </p>
                    )}
                  </div>
                  {(form.type === "primaire" || form.type === "secondaire") && (
                    <SchoolProfileFields
                      type={form.type}
                      idPrefix="signup"
                      sections={form.sections}
                      enseignements={form.enseignements}
                      onSections={(v) => set("sections", v)}
                      onEnseignements={(v) => set("enseignements", v)}
                      errors={{ sections: errors.sections, enseignements: errors.enseignements }}
                    />
                  )}
                  <Field
                    id="signup-city"
                    label="Ville"
                    required
                    autoComplete="address-level2"
                    value={form.city}
                    error={errors.city}
                    onChange={(e) => set("city", e.target.value)}
                  />
                </>
              )}

              {step === 1 && (
                <>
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
                </>
              )}

              {step === 2 && (
                <>
                  <Field
                    id="signup-email"
                    label="E-mail"
                    type="email"
                    required
                    autoComplete="email"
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
                  <div>
                    <label className="flex items-start gap-3 text-body text-neutral-700">
                      <input
                        id="signup-consent"
                        type="checkbox"
                        checked={form.consent}
                        aria-invalid={!!errors.consent}
                        aria-describedby={
                          errors.consent ? "signup-consent-error" : undefined
                        }
                        onChange={(e) => set("consent", e.target.checked)}
                        className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
                      />
                      <span>
                        J'accepte les{" "}
                        <a
                          href="/cgv"
                          target="_blank"
                          rel="noopener"
                          className="font-medium text-brand-700 underline"
                        >
                          conditions générales
                        </a>{" "}
                        et la{" "}
                        <a
                          href="/confidentialite"
                          target="_blank"
                          rel="noopener"
                          className="font-medium text-brand-700 underline"
                        >
                          politique de confidentialité
                        </a>
                        .
                      </span>
                    </label>
                    {errors.consent && (
                      <p
                        id="signup-consent-error"
                        className="mt-1 text-caption text-danger-600"
                      >
                        {errors.consent}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Champ piège : invisible et hors du parcours clavier, rempli seulement par les robots. */}
            <div
              aria-hidden="true"
              className="absolute -left-[9999px] h-px w-px overflow-hidden"
            >
              <label htmlFor="signup-website">Site web</label>
              <input
                id="signup-website"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-danger-50 px-3 py-2 text-body text-danger-700"
              >
                {formError}
              </p>
            )}

            <div className="mt-6 flex gap-3 sm:mt-8">
              {step > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={submitting}
                  onClick={() => setStep(step - 1)}
                  aria-label="Retour à l'étape précédente"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">Retour</span>
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                className="flex-1"
                loading={submitting}
              >
                {isLast ? "Créer mon établissement" : "Continuer"}
              </Button>
            </div>

            <p className="mt-6 text-center text-body text-neutral-600">
              Déjà inscrit ?{" "}
              <Link
                to="/connexion"
                className="font-medium text-brand-700 hover:underline"
              >
                Se connecter
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

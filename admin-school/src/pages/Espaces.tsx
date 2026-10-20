import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronRightIcon,
  ClipboardCheckIcon,
  FileTextIcon,
  LogoMark,
  PlusIcon,
  WalletIcon,
  navToneClasses,
} from "@nova-school/ui";
import { useAuth } from "../lib/auth";
import { ESPACES, espaceHome, espacesForRole, navForEspace } from "../lib/espaces";
import { useSchool } from "../lib/school";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bon après-midi";
  return "Bonsoir";
}

/**
 * Lanceur d'espaces (vision Novaskul) : page d'arrivée de la direction. Un bandeau d'accueil,
 * les actions du quotidien, puis une carte par espace avec ses raccourcis.
 */
export function Espaces() {
  const { role } = useAuth();
  const school = useSchool();
  const schoolType = school?.type ?? null;
  const espaces = espacesForRole(role);
  const [params] = useSearchParams();
  const welcome = params.get("bienvenue") === "1";

  const quickActions = [
    role === "admin_ecole" || role === "censeur"
      ? { label: "Inscrire un élève", href: "/eleves/nouveau", icon: <PlusIcon className="h-5 w-5" /> }
      : null,
    { label: "Faire l'appel", href: "/appel", icon: <ClipboardCheckIcon className="h-5 w-5" /> },
    role === "admin_ecole" ? { label: "Encaisser un paiement", href: "/paiements", icon: <WalletIcon className="h-5 w-5" /> } : null,
    role === "admin_ecole" || role === "censeur"
      ? { label: "Générer les bulletins", href: "/bulletins", icon: <FileTextIcon className="h-5 w-5" /> }
      : null,
  ].filter((a): a is { label: string; href: string; icon: JSX.Element } => a !== null);

  const quotaPercent =
    school && school.maxStudents > 0
      ? Math.min(100, Math.round((school.currentStudentCount / school.maxStudents) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-8">
      {welcome && (
        <section role="status" className="rounded-2xl border border-brand-200 bg-brand-25 p-lg">
          <p className="text-title text-neutral-900">Bienvenue sur Novaskul !</p>
          <p className="mt-1 text-body text-neutral-700">
            Votre établissement est prêt, au palier gratuit Découverte (50 élèves au plus, les 3 espaces).
            Commencez par créer vos classes, puis inscrivez vos élèves. Un e-mail de confirmation vous a
            été envoyé.
          </p>
          <Link
            to="/classes"
            className="mt-3 inline-flex min-h-touch items-center gap-1 text-body font-semibold text-brand-700 hover:text-brand-800"
          >
            Créer mes classes
            <ChevronRightIcon className="h-4 w-4" />
          </Link>
        </section>
      )}
      <section className="bg-brand-hero relative overflow-hidden rounded-2xl p-xl text-white sm:p-2xl">
        <LogoMark size={160} className="pointer-events-none absolute -bottom-10 -right-8 opacity-[0.12]" />
        {school ? (
          <>
            <p className="text-body text-brand-100/90">
              {greeting()} · Année scolaire {school.academicYear}
            </p>
            <p className="mt-1 text-display">{school.name}</p>
            <div className="mt-6 max-w-sm">
              <div className="flex items-baseline justify-between text-body text-brand-100/90">
                <span>Élèves inscrits</span>
                <span className="font-semibold text-white">
                  {school.currentStudentCount} / {school.maxStudents}
                </span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"
                role="progressbar"
                aria-label="Places utilisées"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={quotaPercent}
              >
                <div className="h-full rounded-full bg-accent-400" style={{ width: `${quotaPercent}%` }} />
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3" role="status" aria-label="Chargement">
            <div className="h-4 w-48 animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
            <div className="h-8 w-72 max-w-full animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
            <div className="mt-4 h-2 w-64 max-w-full animate-pulse rounded bg-white/15 motion-reduce:animate-none" />
          </div>
        )}
      </section>

      {quickActions.length > 0 && (
        <section aria-labelledby="actions-title">
          <h2 id="actions-title" className="text-title text-neutral-900">
            Au quotidien
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quickActions.map((a) => (
              <li key={a.href}>
                <Link
                  to={a.href}
                  className="flex h-full min-h-touch items-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-body font-medium text-neutral-800 shadow-sm transition hover:border-brand-200 hover:bg-brand-25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    {a.icon}
                  </span>
                  {a.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="espaces-title">
        <h2 id="espaces-title" className="text-title text-neutral-900">
          Vos espaces
        </h2>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {espaces.map((key) => {
            const def = ESPACES[key];
            const tone = navToneClasses[def.tone];
            const links = navForEspace(key, role, schoolType);
            return (
              <li key={key} className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-lg shadow-sm">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${tone.tile}`}>
                  <def.Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-4 text-title text-neutral-900">{def.label}</h3>
                <p className="mt-1 text-body text-neutral-600">{def.tagline}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {links.map((l) => (
                    <li key={l.key}>
                      <Link
                        to={l.href}
                        className="inline-flex min-h-[32px] items-center rounded-full bg-neutral-100 px-3 text-caption font-medium text-neutral-700 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  to={espaceHome(key, role, schoolType)}
                  className="mt-auto inline-flex min-h-touch items-center gap-1 pt-4 text-body font-semibold text-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                >
                  Ouvrir {def.label}
                  <ChevronRightIcon className="h-4 w-4" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangleIcon, Card, ErrorBanner, GridIcon, Skeleton, UsersIcon } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenClasses, listenGradeCorrectionRequests, listenTeachers } from "../../lib/firestore";
import { useSchool } from "../../lib/school";
import type { GradeCorrectionRequest, SchoolClass, Teacher } from "../../lib/types";

const fmt = new Intl.NumberFormat("fr-FR");

function StatTile({
  label,
  value,
  hint,
  icon,
  to,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: JSX.Element;
  to?: string;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-body text-neutral-600">
        <span className="h-5 w-5 text-neutral-400">{icon}</span>
        {label}
      </span>
      <span className="mt-2 block text-display tabular-nums text-neutral-900">{value}</span>
      {hint && <span className="mt-1 block text-caption text-neutral-500">{hint}</span>}
    </>
  );
  const cls = "block h-full rounded-xl border border-neutral-200 bg-white p-lg shadow-sm";
  return to ? (
    <Link
      to={to}
      className={`${cls} transition hover:border-neutral-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600`}
    >
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/**
 * Effectif par classe : barres horizontales (une seule série, donc pas de légende — le titre la
 * nomme), valeur écrite au bout de chaque barre, info-bulle au survol et au focus clavier.
 */
function ClassSizesChart({ classes, total }: { classes: SchoolClass[]; total: number }) {
  const max = Math.max(1, ...classes.map((c) => c.effectif ?? 0));
  return (
    <ul className="flex flex-col gap-0.5" aria-label="Effectif par classe">
      {classes.map((c) => {
        const n = c.effectif ?? 0;
        const share = total > 0 ? Math.round((n / total) * 100) : 0;
        const tip = `${c.name} : ${fmt.format(n)} élève${n > 1 ? "s" : ""} (${share} % de l'effectif)`;
        return (
          <li key={c.id} className="group relative">
            <Link
              to={`/classes/${c.id}`}
              aria-label={tip}
              className="grid grid-cols-[minmax(5rem,9rem)_1fr] items-center gap-3 rounded-md px-2 py-1.5 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            >
              <span className="truncate text-body text-neutral-700">{c.name}</span>
              <span className="flex items-center gap-2">
                <span className="h-3 rounded-r bg-brand-600" style={{ width: `${Math.max(2, (n / max) * 100)}%` }} />
                <span className="shrink-0 text-caption font-medium tabular-nums text-neutral-700">{fmt.format(n)}</span>
              </span>
            </Link>
            <span
              role="tooltip"
              className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-900 px-2 py-1 text-caption text-white shadow-md group-hover:block group-focus-within:block"
            >
              {tip}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Espace Pilotage : indicateurs de l'établissement en un coup d'œil. */
export function Dashboard() {
  const { schoolId } = useAuth();
  const school = useSchool();
  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [teachers, setTeachers] = useState<Teacher[] | null>(null);
  const [corrections, setCorrections] = useState<GradeCorrectionRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    const onError = (err: Error) => setError(err.message);
    const unsubs = [
      listenClasses(schoolId, setClasses, onError),
      listenTeachers(schoolId, setTeachers, onError),
      listenGradeCorrectionRequests(schoolId, setCorrections, onError),
    ];
    return () => unsubs.forEach((u) => u());
  }, [schoolId]);

  const sortedClasses = useMemo(
    () => [...(classes ?? [])].sort((a, b) => (b.effectif ?? 0) - (a.effectif ?? 0)),
    [classes]
  );

  if (error) return <ErrorBanner message={error} />;

  const loading = !school || classes === null || teachers === null || corrections === null;
  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-16" />
            </Card>
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const total = school.currentStudentCount;
  const activeTeachers = teachers.filter((t) => t.status === "actif").length;
  const pending = corrections.filter((c) => c.status === "en_attente").length;
  const quotaPercent = school.maxStudents > 0 ? Math.min(100, Math.round((total / school.maxStudents) * 100)) : 0;
  const average = classes.length > 0 ? Math.round(total / classes.length) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-body text-neutral-500">Année scolaire {school.academicYear}</p>
        <p className="text-title-lg text-neutral-900">{school.name}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Élèves inscrits" value={fmt.format(total)} icon={<UsersIcon />} to="/eleves" />
        <StatTile
          label="Classes"
          value={fmt.format(classes.length)}
          hint={classes.length > 0 ? `${fmt.format(average)} élèves en moyenne` : undefined}
          icon={<GridIcon />}
          to="/classes"
        />
        <StatTile label="Enseignants actifs" value={fmt.format(activeTeachers)} icon={<UsersIcon />} to="/enseignants" />
        <StatTile
          label="Corrections en attente"
          value={fmt.format(pending)}
          hint={pending > 0 ? "À valider dans Pédagogie" : "Rien à valider"}
          icon={<AlertTriangleIcon />}
          to="/corrections"
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-title text-neutral-900">Places utilisées</h2>
          <p className="text-body tabular-nums text-neutral-700">
            <span className="font-semibold text-neutral-900">{fmt.format(total)}</span> sur{" "}
            {fmt.format(school.maxStudents)} · {quotaPercent} %
          </p>
        </div>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-brand-50"
          role="meter"
          aria-label="Places utilisées"
          aria-valuemin={0}
          aria-valuemax={school.maxStudents}
          aria-valuenow={total}
        >
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${quotaPercent}%` }} />
        </div>
        {quotaPercent >= 90 && (
          <p className="mt-3 flex items-center gap-2 text-body text-warning-700">
            <AlertTriangleIcon className="h-4 w-4 shrink-0" />
            Bientôt complet : contactez Novaskul pour augmenter votre capacité.
          </p>
        )}
      </Card>

      <Card>
        <h2 className="text-title text-neutral-900">Effectif par classe</h2>
        <p className="mt-1 text-body text-neutral-500">Classes de la plus chargée à la moins chargée.</p>
        <div className="mt-4">
          {sortedClasses.length === 0 ? (
            <p className="text-body text-neutral-500">
              Aucune classe pour l'instant.{" "}
              <Link to="/classes" className="font-medium text-brand-700 hover:underline">
                Créer une classe
              </Link>
            </p>
          ) : (
            <ClassSizesChart classes={sortedClasses} total={total} />
          )}
        </div>
      </Card>
    </div>
  );
}

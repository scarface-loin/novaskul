import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Card,
  ChevronRightIcon,
  ErrorBanner,
  FileTextIcon,
  NovaMark,
  Skeleton,
  UsersIcon,
  WalletIcon,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { getSchool } from "../../lib/firestore";
import type { School } from "../../lib/types";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bon après-midi";
  return "Bonsoir";
}

export function Dashboard() {
  const { schoolId } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    setLoading(true);
    getSchool(schoolId)
      .then(setSchool)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [schoolId]);

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-8 w-16" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) return <ErrorBanner message={error} />;
  if (!school) return null;

  const quotaPercent = school.maxStudents > 0 ? Math.min(100, Math.round((school.currentStudentCount / school.maxStudents) * 100)) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-nova-aurora relative overflow-hidden rounded-xl p-lg text-white sm:p-xl">
        <NovaMark className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 text-white/10" />
        <p className="text-caption text-brand-200/80">
          {greeting()} · Année académique {school.academicYear}
        </p>
        <p className="mt-1 text-title-lg">{school.name}</p>
        <div className="mt-4 max-w-xs">
          <div className="flex items-baseline justify-between text-caption text-brand-100/80">
            <span>Élèves inscrits</span>
            <span>
              {school.currentStudentCount}/{school.maxStudents}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-accent-400" style={{ width: `${quotaPercent}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Link to="/eleves">
          <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <UsersIcon className="h-5 w-5" />
            </span>
            <p className="mt-3 flex items-center justify-between gap-1 text-body font-medium text-neutral-900">
              Gérer les élèves
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-neutral-400" />
            </p>
          </Card>
        </Link>
        <Link to="/paiements">
          <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-warning-50 text-warning-600">
              <WalletIcon className="h-5 w-5" />
            </span>
            <p className="mt-3 flex items-center justify-between gap-1 text-body font-medium text-neutral-900">
              Voir les impayés
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-neutral-400" />
            </p>
          </Card>
        </Link>
        <Link to="/bulletins">
          <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99]">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-50 text-accent-600">
              <FileTextIcon className="h-5 w-5" />
            </span>
            <p className="mt-3 flex items-center justify-between gap-1 text-body font-medium text-neutral-900">
              Générer des bulletins
              <ChevronRightIcon className="h-4 w-4 shrink-0 text-neutral-400" />
            </p>
          </Card>
        </Link>
      </div>
    </div>
  );
}

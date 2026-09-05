import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, ErrorBanner, Skeleton, UsersIcon, WalletIcon } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { getSchool } from "../../lib/firestore";
import type { School } from "../../lib/types";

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
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-8 w-16" />
          </Card>
        ))}
      </div>
    );
  }

  if (error) return <ErrorBanner message={error} />;
  if (!school) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-title-lg text-neutral-900">{school.name}</p>
        <p className="text-body text-neutral-500">Année académique {school.academicYear}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Card>
          <p className="text-caption text-neutral-500">Élèves inscrits</p>
          <p className="mt-2 text-display text-neutral-900">
            {school.currentStudentCount}
            <span className="text-body font-normal text-neutral-400">/{school.maxStudents}</span>
          </p>
        </Card>
        <Link to="/eleves">
          <Card className="h-full transition active:scale-[0.99]">
            <UsersIcon className="h-6 w-6 text-brand-600" />
            <p className="mt-2 text-body font-medium text-neutral-900">Gérer les élèves</p>
          </Card>
        </Link>
        <Link to="/paiements">
          <Card className="h-full transition active:scale-[0.99]">
            <WalletIcon className="h-6 w-6 text-brand-600" />
            <p className="mt-2 text-body font-medium text-neutral-900">Voir les impayés</p>
          </Card>
        </Link>
      </div>
    </div>
  );
}

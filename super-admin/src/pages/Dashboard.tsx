import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, ErrorBanner, Skeleton, classifyCallableError } from "@nova-school/ui";
import { listSchools, type ListSchoolsResult } from "../lib/callables";

export function Dashboard() {
  const [data, setData] = useState<ListSchoolsResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await listSchools();
      setData(data);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="mt-3 h-8 w-16" />
          </Card>
        ))}
      </div>
    );
  }

  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const kpis = [
    { label: "Établissements", value: data.totals.schoolCount },
    { label: "Actifs", value: data.totals.activeCount },
    { label: "Suspendus", value: data.totals.suspendedCount },
    { label: "Élèves (total)", value: data.totals.totalStudents },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <p className="text-caption text-neutral-500">{k.label}</p>
            <p className="mt-2 text-display text-neutral-900">{k.value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <p className="text-title text-neutral-900">Établissements récents</p>
        <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
          {data.schools.slice(0, 5).map((s) => (
            <li key={s.schoolId} className="py-3">
              <Link to={`/etablissements/${s.schoolId}`} className="text-body font-medium text-brand-700 hover:underline">
                {s.name}
              </Link>
              <p className="text-caption text-neutral-500">
                {s.currentStudentCount}/{s.maxStudents} élèves · {s.academicYear}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

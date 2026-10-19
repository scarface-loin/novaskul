import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Badge,
  BuildingIcon,
  Card,
  CheckIcon,
  ErrorBanner,
  LogoMark,
  PlusIcon,
  Skeleton,
  UsersIcon,
  XIcon,
  classifyCallableError,
} from "@nova-school/ui";
import { listSchools, type ListSchoolsResult } from "../lib/callables";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bon après-midi";
  return "Bonsoir";
}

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
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-3 h-8 w-16" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const kpis = [
    { label: "Établissements actifs", value: data.totals.activeCount, icon: <BuildingIcon className="h-5 w-5" />, tone: "bg-brand-50 text-brand-700" },
    { label: "Suspendus", value: data.totals.suspendedCount, icon: <XIcon className="h-5 w-5" />, tone: "bg-danger-50 text-danger-600" },
    { label: "Élèves (total)", value: data.totals.totalStudents, icon: <UsersIcon className="h-5 w-5" />, tone: "bg-accent-50 text-accent-600" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-brand-hero relative overflow-hidden rounded-xl p-lg text-white sm:p-xl">
        <LogoMark size={150} className="pointer-events-none absolute -bottom-10 -right-8 opacity-[0.12]" />
        <p className="text-caption text-brand-200/80">{greeting()}</p>
        <p className="mt-1 text-title-lg">{data.totals.schoolCount} établissement(s) sur la plateforme</p>
        <p className="mt-2 max-w-md text-body text-brand-100/80">
          {data.totals.totalStudents.toLocaleString("fr-FR")} élèves accompagnés au total.
        </p>
        <Link
          to="/etablissements/nouveau"
          className="mt-4 inline-flex min-h-touch items-center gap-2 rounded-lg bg-white px-4 text-body font-medium text-brand-800 shadow-sm hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-800"
        >
          <PlusIcon className="h-4 w-4" />
          Nouvel établissement
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {kpis.map((k) => (
          <Card key={k.label}>
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${k.tone}`}>{k.icon}</span>
            <p className="mt-3 text-caption text-neutral-500">{k.label}</p>
            <p className="mt-1 text-display text-neutral-900">{k.value.toLocaleString("fr-FR")}</p>
          </Card>
        ))}
      </div>

      <Card className="p-0">
        <p className="p-lg pb-0 text-title text-neutral-900">Établissements récents</p>
        <ul className="mt-3 flex flex-col divide-y divide-neutral-100 px-lg pb-lg">
          {data.schools.slice(0, 5).map((s) => (
            <li key={s.schoolId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <Link to={`/etablissements/${s.schoolId}`} className="text-body font-medium text-brand-700 hover:underline">
                  {s.name}
                </Link>
                <p className="text-caption text-neutral-500">
                  {s.currentStudentCount}/{s.maxStudents} élèves · {s.academicYear}
                </p>
              </div>
              <Badge
                tone={s.status === "active" ? "success" : "danger"}
                icon={s.status === "active" ? <CheckIcon className="h-3 w-3" /> : <XIcon className="h-3 w-3" />}
              >
                {s.status === "active" ? "Actif" : "Suspendu"}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  PlusIcon,
  SearchIcon,
  SkeletonList,
  BuildingIcon,
  classifyCallableError,
} from "@nova-school/ui";
import { listSchools, type SchoolListItem } from "../lib/callables";

export function Schools() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<SchoolListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await listSchools();
      setSchools(data.schools);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!schools) return [];
    const q = query.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter((s) => s.name.toLowerCase().includes(q) || s.adminEmail.toLowerCase().includes(q));
  }, [schools, query]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un établissement…"
            aria-label="Rechercher un établissement"
            className="min-h-touch w-full rounded border border-neutral-300 pl-9 pr-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          />
        </div>
        <Button className="w-full sm:w-auto" onClick={() => navigate("/etablissements/nouveau")}>
          <PlusIcon className="h-4 w-4" />
          Nouvel établissement
        </Button>
      </div>

      {loading && <SkeletonList count={5} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}
      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={<BuildingIcon className="h-10 w-10" />}
          title={query ? "Aucun établissement ne correspond" : "Aucun établissement pour l'instant"}
          description={query ? "Essayez une autre recherche." : "Créez le premier établissement client."}
          action={
            !query && <Button onClick={() => navigate("/etablissements/nouveau")}>Créer un établissement</Button>
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          {/* Liste de cards sur mobile (section 5) */}
          <ul className="flex flex-col gap-3 lg:hidden">
            {filtered.map((s) => (
              <li key={s.schoolId}>
                <Link to={`/etablissements/${s.schoolId}`} className="block">
                  <Card className="active:scale-[0.99] transition">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-body font-semibold text-neutral-900">{s.name}</p>
                        <p className="text-caption text-neutral-500">{s.adminEmail}</p>
                      </div>
                      <Badge tone={s.status === "active" ? "success" : "danger"}>
                        {s.status === "active" ? "Actif" : "Suspendu"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-caption text-neutral-500">
                      {s.currentStudentCount}/{s.maxStudents} élèves ({s.quotaUsagePercent}%)
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>

          {/* Table sur desktop (section 5) */}
          <div className="hidden overflow-x-auto rounded-lg border border-neutral-200 bg-white lg:block">
            <table className="w-full text-left text-body">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-caption uppercase text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Établissement</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Élèves</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((s) => (
                  <tr key={s.schoolId} className="hover:bg-neutral-50">
                    <td className="px-4 py-3">
                      <Link to={`/etablissements/${s.schoolId}`} className="font-medium text-brand-700 hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{s.adminEmail}</td>
                    <td className="px-4 py-3 text-neutral-600">
                      {s.currentStudentCount}/{s.maxStudents} ({s.quotaUsagePercent}%)
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={s.status === "active" ? "success" : "danger"}>
                        {s.status === "active" ? "Actif" : "Suspendu"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

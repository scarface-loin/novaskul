import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FloatingActionButton,
  PlusIcon,
  SearchIcon,
  SkeletonList,
  UsersIcon,
  RepeaterBadge,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenStudents } from "../../lib/firestore";
import type { Student } from "../../lib/types";

export function Students() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const [students, setStudents] = useState<Student[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!schoolId) return;
    return listenStudents(
      schoolId,
      (data) => setStudents(data),
      (err) => setError(err.message)
    );
  }, [schoolId]);

  const filtered = useMemo(() => {
    if (!students) return [];
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) => `${s.nom} ${s.prenom}`.toLowerCase().includes(q) || s.matricule.toLowerCase().includes(q)
    );
  }, [students, query]);

  const loading = students === null && !error;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un élève…"
            aria-label="Rechercher un élève"
            className="min-h-touch w-full rounded border border-neutral-300 pl-9 pr-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          />
        </div>
        <Button variant="secondary" onClick={() => navigate("/eleves/importer")}>
          Importer une liste
        </Button>
        <Button className="hidden lg:inline-flex" onClick={() => navigate("/eleves/nouveau")}>
          <PlusIcon className="h-4 w-4" />
          Inscrire un élève
        </Button>
      </div>

      {loading && <SkeletonList count={5} />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={<UsersIcon className="h-10 w-10" />}
          title={query ? "Aucun élève ne correspond" : "Aucun élève inscrit pour l'instant"}
          description={query ? "Essayez une autre recherche." : "Inscrivez le premier élève de l'établissement."}
          action={
            !query && (
              <Link to="/eleves/nouveau" className="inline-flex items-center gap-2 rounded bg-brand-700 px-4 py-2 text-body font-medium text-white">
                <PlusIcon className="h-4 w-4" />
                Inscrire un élève
              </Link>
            )
          }
        />
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          {/* Cards sur mobile (section 5) */}
          <ul className="flex flex-col gap-3 lg:hidden">
            {filtered.map((s) => (
              <li key={s.id}>
                <Card
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/eleves/${s.id}`)}
                  onKeyDown={(e) => e.key === "Enter" && navigate(`/eleves/${s.id}`)}
                  className="cursor-pointer transition hover:border-neutral-300 active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-body font-semibold text-neutral-900">
                        {s.nom} {s.prenom}
                        <RepeaterBadge show={s.isRepeater} />
                      </p>
                      <p className="text-caption text-neutral-500">{s.matricule}</p>
                    </div>
                    <Badge tone={s.status === "inscrit" ? "success" : "neutral"}>
                      {s.status === "inscrit" ? "Inscrit" : "Désinscrit"}
                    </Badge>
                  </div>
                  {s.balanceDue > 0 && (
                    <p className="mt-2 text-body font-semibold text-danger-600">
                      Solde dû : {s.balanceDue.toLocaleString("fr-FR")} FCFA
                    </p>
                  )}
                </Card>
              </li>
            ))}
          </ul>

          {/* Table sur desktop (section 5) */}
          <div className="hidden overflow-x-auto rounded-lg border border-neutral-200 bg-white lg:block">
            <table className="w-full text-left text-body">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-caption uppercase text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Matricule</th>
                  <th className="px-4 py-3">Solde dû</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    tabIndex={0}
                    onClick={() => navigate(`/eleves/${s.id}`)}
                    onKeyDown={(e) => e.key === "Enter" && navigate(`/eleves/${s.id}`)}
                    className="cursor-pointer hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600"
                  >
                    <td className="px-4 py-3 font-medium text-neutral-900">
                      {s.nom} {s.prenom}
                      <RepeaterBadge show={s.isRepeater} />
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{s.matricule}</td>
                    <td className={`px-4 py-3 ${s.balanceDue > 0 ? "font-semibold text-danger-600" : "text-neutral-600"}`}>
                      {s.balanceDue.toLocaleString("fr-FR")} FCFA
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={s.status === "inscrit" ? "success" : "neutral"}>
                        {s.status === "inscrit" ? "Inscrit" : "Désinscrit"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <FloatingActionButton icon={<PlusIcon />} label="Inscrire un élève" onClick={() => navigate("/eleves/nouveau")} />
    </div>
  );
}

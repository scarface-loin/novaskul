import { useEffect, useMemo, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { Badge, Button, Card, EmptyState, ErrorBanner, InboxIcon, SearchIcon, SkeletonList } from "@nova-school/ui";
import { LeadDetail } from "../components/LeadDetail";
import type { LayoutContext } from "../components/Layout";
import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TONES,
  subscribeLeads,
  type Lead,
  type LeadStatus,
} from "../lib/leads";

type StatusFilter = LeadStatus | "tous";

const relativeFormat = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

/** « il y a 5 minutes », « hier »… (minutes, heures, jours) ; au-delà d'un mois, la date. */
function formatRelative(date: Date): string {
  // Une horloge cliente en retard sur le serveur ne doit pas produire « dans 2 minutes ».
  const minutes = Math.min(0, Math.round((date.getTime() - Date.now()) / 60_000));
  if (minutes === 0) return "à l'instant";
  if (minutes > -60) return relativeFormat.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relativeFormat.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (days >= -30) return relativeFormat.format(days, "day");
  return date.toLocaleDateString("fr-FR");
}

const LOAD_ERROR = "Impossible de charger les demandes. Vérifiez votre connexion puis réessayez.";

export function Prospects() {
  const { refreshNewLeads } = useOutletContext<LayoutContext>();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("lead");

  const [status, setStatus] = useState<StatusFilter>("tous");
  const [query, setQuery] = useState("");
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    return subscribeLeads(
      status,
      (data) => {
        setLeads(data);
        setLoading(false);
      },
      (err) => {
        console.error("Lecture des prospects impossible", err);
        setError(LOAD_ERROR);
        setLoading(false);
      }
    );
  }, [status, attempt]);

  const filtered = useMemo(() => {
    if (!leads) return [];
    const q = query.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter((l) => l.schoolName.toLowerCase().includes(q) || l.city.toLowerCase().includes(q));
  }, [leads, query]);

  const selected = selectedId && leads ? (leads.find((l) => l.id === selectedId) ?? null) : null;

  function pickFilter(next: StatusFilter) {
    setStatus(next);
    // La demande ouverte n'appartient pas forcément au nouveau filtre : on referme la fiche.
    if (selectedId) setSearchParams({});
  }

  // Une demande qui change de statut sortirait du filtre actif (et de la liste) : on repasse sur
  // « Tous » pour que la fiche reste affichée.
  function handleStatusPicked(next: LeadStatus) {
    if (status !== "tous" && status !== next) setStatus("tous");
  }

  const emptyTitle = query
    ? "Aucune demande ne correspond"
    : status === "tous"
      ? "Aucune demande pour l'instant"
      : "Aucune demande avec ce statut";
  const emptyDescription = query
    ? "Essayez une autre recherche."
    : status === "tous"
      ? "Les demandes de démo envoyées depuis le site vitrine apparaîtront ici."
      : "Choisissez un autre statut pour voir d'autres demandes.";

  return (
    <div className="flex flex-col gap-4">
      {error && <ErrorBanner message={error} onRetry={() => setAttempt((n) => n + 1)} />}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:items-start">
        {/* Liste : masquée sur mobile quand une fiche est ouverte. */}
        <div className={`${selectedId ? "hidden lg:flex" : "flex"} min-w-0 flex-col gap-4`}>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filtrer par statut">
            {(["tous", ...LEAD_STATUSES] as StatusFilter[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => pickFilter(s)}
                className={`min-h-touch shrink-0 rounded-full border px-4 text-body font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                  status === s
                    ? "border-brand-700 bg-brand-700 text-white"
                    : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                {s === "tous" ? "Tous" : LEAD_STATUS_LABELS[s]}
              </button>
            ))}
          </div>

          <div className="relative max-w-sm">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une école ou une ville…"
              aria-label="Rechercher une école ou une ville"
              className="min-h-touch w-full rounded border border-neutral-300 pl-9 pr-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
            />
          </div>

          {loading && <SkeletonList count={5} />}
          {!loading && !error && filtered.length === 0 && (
            <EmptyState
              icon={<InboxIcon className="h-10 w-10" />}
              title={emptyTitle}
              description={emptyDescription}
            />
          )}
          {!loading && !error && filtered.length > 0 && (
            <ul className="flex flex-col gap-3">
              {filtered.map((l) => {
                const isSelected = l.id === selectedId;
                return (
                  <li key={l.id}>
                    <Link
                      to={`?lead=${encodeURIComponent(l.id)}`}
                      aria-current={isSelected ? "true" : undefined}
                      className={`block rounded-lg border bg-white p-lg shadow-sm transition hover:border-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
                        isSelected ? "border-brand-500 ring-1 ring-brand-600" : "border-neutral-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-body font-semibold text-neutral-900">{l.schoolName}</p>
                          <p className="truncate text-caption text-neutral-500">{l.city}</p>
                        </div>
                        <Badge tone={LEAD_STATUS_TONES[l.status]}>{LEAD_STATUS_LABELS[l.status]}</Badge>
                      </div>
                      <p className="mt-2 truncate text-caption text-neutral-600">
                        {l.fullName} · {l.phone}
                      </p>
                      <time
                        dateTime={l.createdAt.toISOString()}
                        title={l.createdAt.toLocaleString("fr-FR")}
                        className="text-caption text-neutral-500"
                      >
                        {formatRelative(l.createdAt)}
                      </time>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Fiche : colonne de droite sur desktop, remplace la liste sur mobile. */}
        <div
          className={`${selectedId ? "block" : "hidden lg:block"} min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto`}
        >
          {!selectedId && (
            <EmptyState
              icon={<InboxIcon className="h-10 w-10" />}
              title="Aucune demande sélectionnée"
              description="Choisissez une demande dans la liste pour voir sa fiche."
            />
          )}
          {selectedId && !leads && !error && <SkeletonList count={1} />}
          {selectedId && leads && selected && (
            <LeadDetail
              key={selected.id}
              lead={selected}
              onBack={() => setSearchParams({})}
              onStatusPicked={handleStatusPicked}
              onStatusSaved={refreshNewLeads}
            />
          )}
          {selectedId && leads && !selected && (
            <Card className="flex flex-col items-start gap-3">
              <p className="text-body text-neutral-900">Demande introuvable.</p>
              <Button variant="secondary" onClick={() => setSearchParams({})}>
                Retour à la liste
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

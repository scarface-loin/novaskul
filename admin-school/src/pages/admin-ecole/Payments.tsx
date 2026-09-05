import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, EmptyState, ErrorBanner, SkeletonList, WalletIcon, classifyCallableError } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listOverdueStudents, type OverdueStudent } from "../../lib/callables";

/**
 * Exemple concret suivi tel quel (section 5 de FRONTEND-UX-RESPONSIVE-GUIDE.md) : nom/prénom en
 * gras, classe en dessous en plus petit, `balanceDue` bien visible en couleur d'alerte,
 * échéance en petit texte — toute la card ouvre la fiche de paiement.
 */
export function Payments() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const [overdue, setOverdue] = useState<OverdueStudent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await listOverdueStudents({ schoolId });
      setOverdue(data.overdue);
    } catch (err) {
      setError(classifyCallableError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-title text-neutral-900">Impayés</p>
        <p className="text-body text-neutral-500">Élèves avec un solde dû dépassant l'échéance.</p>
      </div>

      {loading && <SkeletonList count={5} />}
      {!loading && error && <ErrorBanner message={error} onRetry={load} />}
      {!loading && !error && overdue?.length === 0 && (
        <EmptyState icon={<WalletIcon className="h-10 w-10" />} title="Aucun impayé" description="Tous les paiements sont à jour." />
      )}

      {!loading && !error && overdue && overdue.length > 0 && (
        <ul className="flex flex-col gap-3">
          {overdue.map((s) => (
            <li key={s.studentId}>
              <Card
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/paiements/${s.studentId}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/paiements/${s.studentId}`)}
                className="cursor-pointer transition hover:border-neutral-300 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-neutral-900">
                      {s.nom} {s.prenom}
                    </p>
                    <p className="text-caption text-neutral-500">{s.className}</p>
                    <p className="mt-1 text-caption text-neutral-400">Échéance : {s.dueDate}</p>
                  </div>
                  <p className="shrink-0 text-title text-danger-600">{s.balanceDue.toLocaleString("fr-FR")} FCFA</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

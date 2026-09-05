import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, EmptyState, ErrorBanner, SkeletonList } from "@nova-school/ui";
import { useAssignments } from "../lib/useAssignments";

/** Remplace le cul-de-sac "choisissez d'abord une classe depuis Mes classes" quand on arrive sur
 * un écran enseignant (scanner, notes) sans `classId`/`subjectId` en query params — typiquement
 * en cliquant sur l'entrée de nav directe plutôt qu'un bouton "Scanner"/"Notes" depuis une carte
 * de classe. Propose directement le choix ici, sans obliger un aller-retour par Mes classes. */
export function AssignmentPicker({
  basePath,
  title,
  description,
  icon,
}: {
  basePath: string;
  title: string;
  description: string;
  icon: ReactNode;
}) {
  const navigate = useNavigate();
  const { rows, error } = useAssignments();
  const [selected, setSelected] = useState("");

  const loading = rows === null && !error;

  if (loading) return <SkeletonList count={2} />;
  if (error) return <ErrorBanner message={error} />;

  if (rows && rows.length === 0) {
    return (
      <EmptyState
        icon={icon}
        title="Aucune classe assignée"
        description="Contactez l'administration de l'établissement pour vos affectations."
      />
    );
  }

  return (
    <Card className="flex flex-col items-center gap-4 py-2xl text-center">
      {icon}
      <div>
        <p className="text-title text-neutral-900">{title}</p>
        <p className="mt-1 max-w-[40ch] text-body text-neutral-500">{description}</p>
      </div>
      <div className="flex w-full max-w-sm flex-col gap-3">
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          aria-label="Classe et matière"
          className="min-h-touch rounded border border-neutral-300 px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <option value="">Choisir une classe et une matière…</option>
          {rows?.map((r) => (
            <option key={`${r.classId}-${r.subjectId}`} value={`${r.classId}|${r.subjectId}`}>
              {r.className} · {r.subjectName}
            </option>
          ))}
        </select>
        <Button
          disabled={!selected}
          onClick={() => {
            const [classId, subjectId] = selected.split("|");
            navigate(`${basePath}?classId=${classId}&subjectId=${subjectId}`, { replace: true });
          }}
        >
          Continuer
        </Button>
      </div>
    </Card>
  );
}

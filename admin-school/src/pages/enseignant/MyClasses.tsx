import { useNavigate } from "react-router-dom";
import { Card, EmptyState, ErrorBanner, GridIcon, SkeletonList } from "@nova-school/ui";
import { useAssignments } from "../../lib/useAssignments";

export function MyClasses() {
  const navigate = useNavigate();
  const { rows, error } = useAssignments();

  const loading = rows === null && !error;

  return (
    <div className="flex flex-col gap-4">
      {loading && <SkeletonList count={3} />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && rows?.length === 0 && (
        <EmptyState
          icon={<GridIcon className="h-10 w-10" />}
          title="Aucune classe assignée"
          description="Contactez l'administration de l'établissement pour vos affectations."
        />
      )}

      {!loading && !error && rows && rows.length > 0 && (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={`${r.classId}-${r.subjectId}`}>
              <Card>
                <p className="text-body font-semibold text-neutral-900">{r.className}</p>
                <p className="text-caption text-neutral-500">{r.subjectName}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => navigate(`/scanner?classId=${r.classId}&subjectId=${r.subjectId}`)}
                    className="rounded border border-neutral-300 px-3 py-2 text-caption font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Scanner une fiche
                  </button>
                  <button
                    onClick={() => navigate(`/notes?classId=${r.classId}&subjectId=${r.subjectId}`)}
                    className="rounded border border-neutral-300 px-3 py-2 text-caption font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    Notes
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  ChevronRightIcon,
  EmptyState,
  ErrorBanner,
  FloatingActionButton,
  PlusIcon,
  SkeletonList,
  UsersIcon,
} from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { listenTeachers } from "../../lib/firestore";
import type { Teacher } from "../../lib/types";

export function Teachers() {
  const navigate = useNavigate();
  const { schoolId } = useAuth();
  const [teachers, setTeachers] = useState<Teacher[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) return;
    return listenTeachers(schoolId, setTeachers, (err) => setError(err.message));
  }, [schoolId]);

  const loading = teachers === null && !error;

  return (
    <div className="flex flex-col gap-4 pb-24 lg:pb-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-title text-neutral-900">Enseignants</p>
          <p className="text-body text-neutral-500">Comptes et affectations classe/matière.</p>
        </div>
        <Button className="hidden lg:inline-flex" onClick={() => navigate("/enseignants/nouveau")}>
          <PlusIcon className="h-4 w-4" />
          Nouvel enseignant
        </Button>
      </div>

      {loading && <SkeletonList count={4} />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && teachers?.length === 0 && (
        <EmptyState
          icon={<UsersIcon className="h-10 w-10" />}
          title="Aucun enseignant"
          description="Créez le premier compte enseignant de l'établissement."
        />
      )}

      {!loading && !error && teachers && teachers.length > 0 && (
        <ul className="flex flex-col gap-3">
          {teachers.map((t) => (
            <li key={t.id}>
              <Card
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/enseignants/${t.id}`)}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/enseignants/${t.id}`)}
                className="cursor-pointer transition hover:border-neutral-300 active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-neutral-900">
                      {t.nom} {t.prenom}
                    </p>
                    <p className="text-caption text-neutral-500">{t.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone={t.status === "actif" ? "success" : "neutral"}>
                      {t.status === "actif" ? "Actif" : "Inactif"}
                    </Badge>
                    <ChevronRightIcon className="h-5 w-5 text-neutral-400" />
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <FloatingActionButton icon={<PlusIcon />} label="Nouvel enseignant" onClick={() => navigate("/enseignants/nouveau")} />
    </div>
  );
}

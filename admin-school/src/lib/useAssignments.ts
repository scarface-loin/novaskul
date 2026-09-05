import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { getClass, getSubjectName, getTeacher } from "./firestore";

export interface ResolvedAssignment {
  classId: string;
  subjectId: string;
  className: string;
  subjectName: string;
}

/** Résout les affectations (classId/subjectId) du propre document enseignant connecté (ID =
 * UID Auth, section 11 pièges connus) en noms lisibles — utilisé par « Mes classes » et par tout
 * écran qui doit proposer un sélecteur classe/matière (scanner, notes) quand on y arrive sans
 * `classId`/`subjectId` déjà choisis. */
export function useAssignments(): { rows: ResolvedAssignment[] | null; error: string | null } {
  const { schoolId, user } = useAuth();
  const [rows, setRows] = useState<ResolvedAssignment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId || !user) return;
    let cancelled = false;

    (async () => {
      try {
        const teacher = await getTeacher(schoolId, user.uid);
        const assignments = teacher?.assignments ?? [];
        const resolved = await Promise.all(
          assignments.map(async (a) => {
            const [cls, subjectName] = await Promise.all([
              getClass(schoolId, a.classId),
              getSubjectName(schoolId, a.classId, a.subjectId),
            ]);
            return {
              classId: a.classId,
              subjectId: a.subjectId,
              className: cls?.name ?? a.classId,
              subjectName: subjectName ?? a.subjectId,
            };
          })
        );
        if (!cancelled) setRows(resolved);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [schoolId, user]);

  return { rows, error };
}

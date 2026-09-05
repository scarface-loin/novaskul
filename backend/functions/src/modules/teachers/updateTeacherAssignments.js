const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { computeAssignedClassIds } = require('../../lib/assignments');

// admin_ecole - Modifie les couples classe/matière assignés à un enseignant après sa création
// (section 9.1 : "lui assigner un ou plusieurs couples classe/matière" - nécessaire en usage
// réel pour ajuster les assignations en cours d'année, non détaillée séparément en section 12).
exports.updateTeacherAssignments = onCall({ region: REGION }, async (request) => {
  const { schoolId, teacherId, assignments } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);
  if (!teacherId || !Array.isArray(assignments)) invalidArgument('teacherId et assignments (tableau) requis.');

  const ref = db.doc(`schools/${schoolId}/teachers/${teacherId}`);
  const snap = await ref.get();
  if (!snap.exists) notFound('Enseignant introuvable.');
  const previousAssignments = snap.data().assignments || [];

  await ref.update({ assignments, assignedClassIds: computeAssignedClassIds(assignments) });

  const removed = previousAssignments.filter(
    (prev) => !assignments.some((a) => a.classId === prev.classId && a.subjectId === prev.subjectId)
  );
  await Promise.all([
    ...assignments.map(({ classId, subjectId }) =>
      db.doc(`schools/${schoolId}/classes/${classId}/subjects/${subjectId}`).update({ teacherUid: teacherId }).catch(() => {})
    ),
    ...removed.map(({ classId, subjectId }) =>
      db.doc(`schools/${schoolId}/classes/${classId}/subjects/${subjectId}`).get().then((subjectSnap) => {
        if (subjectSnap.exists && subjectSnap.data().teacherUid === teacherId) {
          return subjectSnap.ref.update({ teacherUid: null });
        }
      }).catch(() => {})
    ),
  ]);

  return { teacherId, assignments };
});

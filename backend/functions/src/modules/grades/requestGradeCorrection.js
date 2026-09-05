const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { requireAssignment } = require('../../lib/teacherGuard');

// enseignant / admin_ecole - Signale une erreur sur une note déjà validée et propose une
// correction (nouvelle demande, non prévue au cahier des charges initial). L'élève n'ayant pas
// de compte dans ce système (portail élève reporté en V2), c'est l'enseignant ou l'admin école
// qui saisit la demande en son nom une fois le signalement fait à l'école. La correction n'est
// PAS appliquée immédiatement : elle reste `en_attente` jusqu'à validation par un admin école
// (reviewGradeCorrection) - toujours une personne différente si c'est un enseignant qui a
// soumis, pour un minimum de contrôle à quatre yeux sur une modification de note déjà saisie.
exports.requestGradeCorrection = onCall({ region: REGION }, async (request) => {
  const { schoolId, studentId, subjectId, periodId, sequenceKey, requestedValue, reason } = request.data || {};
  requireRole(request.auth, [ROLES.ENSEIGNANT, ROLES.ADMIN_ECOLE]);
  requireSchoolMatch(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!studentId || !subjectId || !periodId || !sequenceKey) {
    invalidArgument('studentId, subjectId, periodId et sequenceKey requis.');
  }
  if (requestedValue != null && (typeof requestedValue !== 'number' || requestedValue < 0 || requestedValue > 20)) {
    invalidArgument('requestedValue doit être un nombre entre 0 et 20, ou null (absence).');
  }
  if (!reason || !reason.trim()) {
    invalidArgument('reason (description de l\'erreur signalée) requis.');
  }

  const gradeId = `${studentId}_${subjectId}_${periodId}_${sequenceKey}`;
  const gradeRef = db.doc(`schools/${schoolId}/grades/${gradeId}`);
  const gradeSnap = await gradeRef.get();
  if (!gradeSnap.exists) notFound("Aucune note validée trouvée pour ces studentId/subjectId/periodId/sequenceKey.");
  const grade = gradeSnap.data();

  await requireAssignment(request.auth, schoolId, grade.classId, subjectId);

  const requestRef = db.collection(`schools/${schoolId}/gradeCorrectionRequests`).doc();
  await requestRef.set({
    gradeId,
    studentId,
    classId: grade.classId,
    subjectId,
    periodId,
    sequenceKey,
    currentValue: grade.value ?? null,
    requestedValue: requestedValue ?? null,
    reason: reason.trim(),
    requestedBy: request.auth.uid,
    status: 'en_attente',
    reviewedBy: null,
    reviewNote: null,
    createdAt: FieldValue.serverTimestamp(),
    reviewedAt: null,
  });

  return { requestId: requestRef.id };
});

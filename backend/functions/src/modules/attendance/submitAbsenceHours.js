const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { periodSequences } = require('../../lib/academicPeriods');
const { validateAbsenceEntries } = require('../../lib/absenceHours');

// Direction, surveillant général, secrétaire pédagogique - heures d'absence d'une classe pour une
// séquence. Un document par élève et par séquence : les bulletins les additionnent.
exports.submitAbsenceHours = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, periodId, sequenceKey, entries } = request.data || {};
  requireRole(request.auth, [ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL, ROLES.SECRETAIRE]);
  requireSchoolMatch(request.auth, schoolId);
  if (!classId || !periodId || !sequenceKey) invalidArgument('classId, periodId et sequenceKey requis.');
  const { data: school } = await loadActiveSchoolOrThrow(schoolId);

  const periodSnap = await db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get();
  if (!periodSnap.exists) notFound('Période introuvable.');
  const sequences = periodSequences(periodSnap.data(), school.bulletinTemplateConfig || {});
  if (!sequences.some((s) => s.key === sequenceKey)) {
    invalidArgument(`La séquence « ${sequenceKey} » n'appartient pas à cette période.`);
  }

  const studentsSnap = await db.collection(`schools/${schoolId}/students`)
    .where('classId', '==', classId).where('status', '==', 'inscrit').get();
  const checked = validateAbsenceEntries(entries, new Set(studentsSnap.docs.map((d) => d.id)));
  if (!checked.ok) invalidArgument(checked.message);

  const batch = db.batch();
  checked.value.forEach((e) => {
    batch.set(db.doc(`schools/${schoolId}/absenceHours/${e.studentId}_${periodId}_${sequenceKey}`), {
      ...e,
      classId,
      periodId,
      sequenceKey,
      enteredBy: request.auth.uid,
      enteredAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
  return { count: checked.value.length };
});

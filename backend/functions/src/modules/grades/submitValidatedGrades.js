const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { requireGradeEntry } = require('../../lib/teacherGuard');
const { requirePeriodSequence } = require('../../lib/periodGuard');

// Enseignant, direction, secrétaire pédagogique - Écriture définitive des notes validées dans /grades (section 9.2, étape 5)
exports.submitValidatedGrades = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, subjectId, periodId, sequenceKey, grades, sourceImageStoragePath, enteredVia } = request.data || {};
  requireRole(request.auth, [ROLES.ENSEIGNANT, ROLES.SURVEILLANT_GENERAL, ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SECRETAIRE]);
  requireSchoolMatch(request.auth, schoolId);
  const { data: school } = await loadActiveSchoolOrThrow(schoolId);

  if (!classId || !subjectId || !periodId || !sequenceKey) {
    invalidArgument('classId, subjectId, periodId et sequenceKey requis.');
  }
  if (!Array.isArray(grades) || grades.length === 0) invalidArgument('grades (tableau non vide) requis.');

  await requireGradeEntry(request.auth, schoolId, classId, subjectId);
  await requirePeriodSequence(schoolId, periodId, sequenceKey, school.bulletinTemplateConfig);

  for (const g of grades) {
    if (!g.studentId) invalidArgument('Chaque entrée de grades doit avoir un studentId.');
    if (g.value != null && (g.value < 0 || g.value > 20)) invalidArgument('Chaque note doit être comprise entre 0 et 20.');
  }

  const batch = db.batch();
  grades.forEach((g) => {
    const gradeId = `${g.studentId}_${subjectId}_${periodId}_${sequenceKey}`;
    const ref = db.doc(`schools/${schoolId}/grades/${gradeId}`);
    batch.set(ref, {
      studentId: g.studentId,
      classId,
      subjectId,
      periodId,
      value: g.value ?? null,
      sequenceKey,
      enteredVia: enteredVia || 'manuel',
      sourceImageStoragePath: sourceImageStoragePath || null,
      confidenceScore: g.confidence ?? null,
      status: 'validee',
      enteredBy: request.auth.uid,
      enteredAt: FieldValue.serverTimestamp(),
    });
  });

  await batch.commit();
  return { count: grades.length };
});

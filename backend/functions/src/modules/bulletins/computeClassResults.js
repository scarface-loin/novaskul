const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument } = require('../../lib/errors');
const { loadClassData } = require('./loadClassData');
const { bulletinPlan } = require('../../lib/academicPeriods');
const { computeClassResults: compute } = require('../../lib/gradeCalculations');

// admin_ecole - Calcule moyennes, rangs et profil de classe pour l'ensemble de la classe et
// écrit un bulletin en statut `brouillon` par élève (section 10.4, étape 2). Le PDF n'est
// généré/stocké qu'aux étapes suivantes (generateBulletinPDF pour la prévisualisation,
// confirmAndStoreBulletins pour le stockage définitif).
exports.computeClassResults = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, periodId } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!classId || !periodId) invalidArgument('classId et periodId requis.');

  const { school, periods, subjects, students, gradesMap } = await loadClassData(schoolId, classId, [periodId]);
  const config = school.bulletinTemplateConfig || {};
  const plan = bulletinPlan(periods, periodId, 'trimestre', null, config);
  if (plan.error) invalidArgument(plan.error);
  const results = compute({ students, subjects, gradesMap, config, sequenceKeys: plan.sequenceKeys });

  const batch = db.batch();
  results.forEach((r) => {
    const bulletinRef = db.doc(`schools/${schoolId}/bulletins/${r.studentId}_${periodId}`);
    batch.set(bulletinRef, {
      studentId: r.studentId,
      classId,
      periodId,
      computedResults: r.computedResults,
      classProfileSnapshot: r.classProfileSnapshot,
      status: 'brouillon',
      pdfStoragePath: null,
      generatedAt: FieldValue.serverTimestamp(),
      confirmedAt: null,
    }, { merge: true });
  });
  await batch.commit();

  return {
    classId,
    periodId,
    studentCount: results.length,
    classProfileSnapshot: results[0]?.classProfileSnapshot || null,
    results: results.map((r) => ({ studentId: r.studentId, fullName: r.fullName, moyenneGenerale: r.computedResults.moyenneGenerale, rang: r.computedResults.rang })),
  };
});

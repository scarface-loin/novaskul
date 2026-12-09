const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireBulletinPreparer, invalidArgument } = require('../../lib/errors');
const { loadClassData } = require('./loadClassData');
const { bulletinPlan } = require('../../lib/academicPeriods');
const { computeClassResults: compute } = require('../../lib/gradeCalculations');

// Direction et secrétariat - Calcule moyennes, rangs et profil de classe et écrit un bulletin
// `brouillon` par élève (section 10.4, étape 2). `scope` : 'sequence' (avec `sequenceKey`) ou
// 'trimestre' ; le bulletin du dernier trimestre inclut le bilan annuel. Le PDF n'est produit
// qu'aux étapes suivantes (generateBulletinPDF, confirmAndStoreBulletins).
exports.computeClassResults = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, periodId, scope = 'trimestre', sequenceKey = null } = request.data || {};
  requireBulletinPreparer(request.auth, schoolId);
  if (!classId || !periodId) invalidArgument('classId et periodId requis.');
  if (!['sequence', 'trimestre'].includes(scope)) invalidArgument("scope doit être 'sequence' ou 'trimestre'.");

  const first = await loadClassData(schoolId, classId, [periodId]);
  const config = first.school.bulletinTemplateConfig || {};
  const plan = bulletinPlan(first.periods, periodId, scope, sequenceKey, config);
  if (plan.error) invalidArgument(plan.error);
  // Bilan annuel : les notes de toutes les périodes sont nécessaires.
  const data = plan.annual ? await loadClassData(schoolId, classId, first.periods.map((p) => p.id)) : first;

  const results = compute({
    students: data.students,
    subjects: data.subjects,
    gradesMap: data.gradesMap,
    config,
    sequenceKeys: plan.sequenceKeys,
    annual: plan.annual,
  });

  const batch = db.batch();
  results.forEach((r) => {
    const bulletinRef = db.doc(`schools/${schoolId}/bulletins/${r.studentId}_${periodId}${plan.docSuffix}`);
    batch.set(bulletinRef, {
      studentId: r.studentId,
      classId,
      periodId,
      scope,
      sequenceKey: scope === 'sequence' ? sequenceKey : null,
      title: plan.title,
      sequenceKeys: plan.sequenceKeys,
      sequenceLabels: plan.sequenceLabels,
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
    scope,
    sequenceKey: scope === 'sequence' ? sequenceKey : null,
    title: plan.title,
    studentCount: results.length,
    classProfileSnapshot: results[0]?.classProfileSnapshot || null,
    results: results.map((r) => ({
      studentId: r.studentId,
      fullName: r.fullName,
      moyenneGenerale: r.computedResults.moyenneGenerale,
      rang: r.computedResults.rang,
      annual: r.computedResults.annual ? { moyenneGenerale: r.computedResults.annual.moyenneGenerale, rang: r.computedResults.annual.rang } : null,
    })),
  };
});

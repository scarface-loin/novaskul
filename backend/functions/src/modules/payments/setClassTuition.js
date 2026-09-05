const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Montant total de la pension et plan de tranches par classe (section 6)
exports.setClassTuition = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, tuitionAmount, tuitionInstallments } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!classId || !tuitionAmount || tuitionAmount <= 0) {
    invalidArgument('classId et tuitionAmount (positif) requis.');
  }
  if (!Array.isArray(tuitionInstallments) || tuitionInstallments.length === 0) {
    invalidArgument('tuitionInstallments (au moins une tranche) requis.');
  }

  const hasPercentage = tuitionInstallments.every((i) => i.percentage != null);
  if (hasPercentage) {
    const sum = tuitionInstallments.reduce((a, i) => a + i.percentage, 0);
    if (Math.abs(sum - 100) > 0.01) invalidArgument('La somme des pourcentages des tranches doit être 100.');
  }

  const ref = db.doc(`schools/${schoolId}/classes/${classId}`);
  if (!(await ref.get()).exists) notFound('Classe introuvable.');

  await ref.update({ tuitionAmount, tuitionInstallments });
  return { classId, tuitionAmount };
});

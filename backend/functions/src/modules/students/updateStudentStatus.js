const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Change le statut d'un élève (ex. désinscription). Non listée séparément dans
// le récapitulatif de la section 12, mais nécessaire pour atteindre l'état `desinscrit` prévu
// au modèle de données (section 3.4). Le décrément de `currentStudentCount` associé est géré
// par le trigger onStudentWritten.js.
exports.updateStudentStatus = onCall({ region: REGION }, async (request) => {
  const { schoolId, studentId, status } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);
  if (!['inscrit', 'desinscrit'].includes(status)) {
    invalidArgument("status doit être 'inscrit' ou 'desinscrit'.");
  }

  const ref = db.doc(`schools/${schoolId}/students/${studentId}`);
  if (!(await ref.get()).exists) notFound('Élève introuvable.');

  await ref.update({ status });
  return { studentId, status };
});

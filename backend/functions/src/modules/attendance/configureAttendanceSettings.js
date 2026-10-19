const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole/censeur - décision de politique d'établissement (pas une tâche quotidienne, donc
// pas surveillant_general), même principe que updateBulletinTemplateConfig : configurable sans
// redéploiement.
exports.configureAttendanceSettings = onCall({ region: REGION }, async (request) => {
  const { schoolId, alertThreshold } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!Number.isInteger(alertThreshold) || alertThreshold <= 0) {
    invalidArgument('alertThreshold doit être un entier positif.');
  }

  await db.doc(`schools/${schoolId}`).update({ 'attendanceConfig.alertThreshold': alertThreshold });
  return { schoolId, alertThreshold };
});

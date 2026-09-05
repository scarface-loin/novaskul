const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin, invalidArgument, notFound } = require('../../lib/errors');

// superadmin - Modifie le quota maxStudents d'un établissement (section 4)
exports.updateSchoolQuota = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);
  const { schoolId, maxStudents } = request.data || {};
  if (!schoolId || !maxStudents || maxStudents <= 0) {
    invalidArgument('schoolId et maxStudents (positif) requis.');
  }

  const ref = db.doc(`schools/${schoolId}`);
  const snap = await ref.get();
  if (!snap.exists) notFound('Établissement introuvable.');

  await ref.update({ maxStudents });
  return { schoolId, maxStudents };
});

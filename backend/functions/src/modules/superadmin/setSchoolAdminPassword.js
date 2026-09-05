const { onCall } = require('firebase-functions/v2/https');
const { db, auth } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin, invalidArgument, notFound } = require('../../lib/errors');

// superadmin - Réinitialise le mot de passe du portail école, à tout moment (section 4)
exports.setSchoolAdminPassword = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);
  const { schoolId, newPassword } = request.data || {};
  if (!schoolId || !newPassword || newPassword.length < 8) {
    invalidArgument('schoolId et newPassword (8 caractères minimum) requis.');
  }

  const snap = await db.doc(`schools/${schoolId}`).get();
  if (!snap.exists) notFound('Établissement introuvable.');

  const { adminUid } = snap.data();
  await auth.updateUser(adminUid, { password: newPassword });

  return { schoolId, success: true };
});

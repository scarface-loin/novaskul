const { onCall } = require('firebase-functions/v2/https');
const { db, auth } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Génère/réinitialise le mot de passe du portail enseignant (section 9.1).
// Non listée séparément dans le récapitulatif de la section 12 mais explicitement requise
// par le corps du texte ; ajoutée ici pour compléter createTeacherAccount.
exports.resetTeacherPassword = onCall({ region: REGION }, async (request) => {
  const { schoolId, teacherId, newPassword } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);
  if (!teacherId || !newPassword || newPassword.length < 8) {
    invalidArgument('teacherId et newPassword (8 caractères minimum) requis.');
  }

  const snap = await db.doc(`schools/${schoolId}/teachers/${teacherId}`).get();
  if (!snap.exists) notFound('Enseignant introuvable.');

  await auth.updateUser(snap.data().authUid, { password: newPassword });
  return { teacherId, success: true };
});

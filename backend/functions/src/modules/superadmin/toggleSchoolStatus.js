const { onCall } = require('firebase-functions/v2/https');
const { db, auth } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin, invalidArgument, notFound } = require('../../lib/errors');

// superadmin - Active/suspend un établissement. Un établissement suspendu ne doit plus
// permettre la connexion de son admin ni de ses enseignants (section 4) : on désactive donc
// directement les comptes Firebase Auth correspondants, en plus du flag `status` revérifié
// côté serveur dans chaque Cloud Function (schoolGuard.js).
exports.toggleSchoolStatus = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);
  const { schoolId, status } = request.data || {};
  if (!schoolId || !['active', 'suspendu'].includes(status)) {
    invalidArgument("schoolId et status ('active' ou 'suspendu') requis.");
  }

  const ref = db.doc(`schools/${schoolId}`);
  const snap = await ref.get();
  if (!snap.exists) notFound('Établissement introuvable.');

  const disabled = status === 'suspendu';
  const school = snap.data();

  const teacherUids = [];
  const teachersSnap = await db.collection(`schools/${schoolId}/teachers`).get();
  teachersSnap.forEach((doc) => {
    if (doc.data().authUid) teacherUids.push(doc.data().authUid);
  });

  // Censeur/surveillant_general (createStaffAccount) doivent aussi être coupés à la suspension,
  // même principe que les enseignants ci-dessus.
  const staffUids = [];
  const staffAccountsSnap = await db.collection(`schools/${schoolId}/staffAccounts`).get();
  staffAccountsSnap.forEach((doc) => {
    if (doc.data().authUid) staffUids.push(doc.data().authUid);
  });

  const uidsToUpdate = [school.adminUid, ...teacherUids, ...staffUids].filter(Boolean);
  await Promise.all(uidsToUpdate.map((uid) => auth.updateUser(uid, { disabled }).catch(() => {})));

  await ref.update({ status });

  return { schoolId, status };
});

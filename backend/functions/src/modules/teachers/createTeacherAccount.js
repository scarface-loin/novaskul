const { onCall } = require('firebase-functions/v2/https');
const crypto = require('crypto');
const { db, auth } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { computeAssignedClassIds } = require('../../lib/assignments');

function generateTempPassword() {
  return crypto.randomBytes(9).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) + 'Aa1!';
}

// admin_ecole - Crée un compte enseignant (Firebase Auth + Custom Claims) et lui assigne un
// ou plusieurs couples classe/matière (section 9.1). Le document `/teachers/{uid}` est créé
// avec pour ID l'UID Firebase Auth, ce qui permet aux règles de sécurité et aux Cloud
// Functions de retrouver directement les assignations d'un enseignant via son token.
exports.createTeacherAccount = onCall({ region: REGION }, async (request) => {
  const { schoolId, nom, prenom, telephone, email, password, assignments } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!nom || !prenom || !email) invalidArgument('nom, prenom et email requis.');
  const finalPassword = password || generateTempPassword();

  const userRecord = await auth.createUser({
    email,
    password: finalPassword,
    displayName: `${prenom} ${nom}`,
  });

  try {
    await auth.setCustomUserClaims(userRecord.uid, { role: ROLES.ENSEIGNANT, schoolId });

    const validAssignments = Array.isArray(assignments) ? assignments : [];

    await db.doc(`schools/${schoolId}/teachers/${userRecord.uid}`).set({
      nom,
      prenom,
      telephone: telephone || '',
      email,
      authUid: userRecord.uid,
      assignments: validAssignments,
      assignedClassIds: computeAssignedClassIds(validAssignments),
      status: 'actif',
    });

    await Promise.all(validAssignments.map(({ classId, subjectId }) =>
      db.doc(`schools/${schoolId}/classes/${classId}/subjects/${subjectId}`)
        .update({ teacherUid: userRecord.uid }).catch(() => {})
    ));
  } catch (err) {
    await auth.deleteUser(userRecord.uid).catch(() => {});
    throw err;
  }

  return {
    teacherId: userRecord.uid,
    email,
    temporaryPassword: password ? undefined : finalPassword,
  };
});

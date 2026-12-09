const { onCall } = require('firebase-functions/v2/https');
const crypto = require('crypto');
const { db, auth } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireAdminEcole, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

const CREATABLE_ROLES = [ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL, ROLES.SECRETAIRE];

function generateTempPassword() {
  return crypto.randomBytes(9).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) + 'Aa1!';
}

// admin_ecole uniquement (pas requirePedagogicalStaff) - dans la vraie hiérarchie, c'est le
// proviseur qui nomme censeur et surveillant général, jamais l'inverse. Crée le compte Firebase
// Auth + Custom Claims, et un document `/staffAccounts/{uid}` distinct de `/teachers` (pas
// d'affectations classe/matière) et de `/staff` (registre de paie sans lien Auth, cf.
// setStaffSalary.js) - trois collections pour trois besoins différents.
exports.createStaffAccount = onCall({ region: REGION }, async (request) => {
  const { schoolId, role, nom, prenom, telephone, email, password } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  const { data: school } = await loadActiveSchoolOrThrow(schoolId);

  // Censeur et surveillant général sont des postes MINESEC (secondaire/lycée) - un établissement
  // primaire (structure MINEDUB) n'a qu'un directeur/une directrice (ce compte admin_ecole) et
  // des enseignants, chacun titulaire d'une classe unique (cf. requireAttendanceAccess pour
  // l'appel, géré directement par l'enseignant dans ce cas).
  // Le secrétaire pédagogique existe partout ; censeur et surveillant général seulement au
  // secondaire.
  if (school.type === 'primaire' && role !== ROLES.SECRETAIRE) {
    invalidArgument(
      "Les rôles censeur et surveillant général n'existent pas dans un établissement primaire : seul le secrétaire pédagogique peut être ajouté."
    );
  }

  if (!CREATABLE_ROLES.includes(role)) {
    invalidArgument(`role doit être l'un de : ${CREATABLE_ROLES.join(', ')}.`);
  }
  if (!nom || !prenom || !email) invalidArgument('nom, prenom et email requis.');
  const finalPassword = password || generateTempPassword();

  const userRecord = await auth.createUser({
    email,
    password: finalPassword,
    displayName: `${prenom} ${nom}`,
  });

  try {
    await auth.setCustomUserClaims(userRecord.uid, { role, schoolId });

    await db.doc(`schools/${schoolId}/staffAccounts/${userRecord.uid}`).set({
      nom,
      prenom,
      telephone: telephone || '',
      email,
      authUid: userRecord.uid,
      role,
      status: 'actif',
    });
  } catch (err) {
    await auth.deleteUser(userRecord.uid).catch(() => {});
    throw err;
  }

  return {
    staffId: userRecord.uid,
    role,
    email,
    temporaryPassword: password ? undefined : finalPassword,
  };
});

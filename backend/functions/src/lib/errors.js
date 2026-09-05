const { HttpsError } = require('firebase-functions/v2/https');
const { ROLES } = require('../config/constants');

function requireAuth(auth) {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Authentification requise.');
  }
  return auth;
}

function requireRole(auth, allowedRoles) {
  requireAuth(auth);
  const role = auth.token.role;
  if (!allowedRoles.includes(role)) {
    throw new HttpsError('permission-denied', "Vous n'avez pas le rôle requis pour cette action.");
  }
  return auth;
}

function requireSchoolMatch(auth, schoolId) {
  if (auth.token.role === ROLES.SUPERADMIN) return;
  if (!schoolId || auth.token.schoolId !== schoolId) {
    throw new HttpsError('permission-denied', "Accès refusé à cet établissement.");
  }
}

// Rôle admin_ecole ou enseignant, mais toujours cantonné au schoolId de son token -
// jamais celui envoyé par le client (cf. section 2.1 / 11 du cahier des charges).
function requireAdminEcole(auth, schoolId) {
  requireRole(auth, [ROLES.ADMIN_ECOLE]);
  requireSchoolMatch(auth, schoolId);
}

function requireEnseignantOrAdmin(auth, schoolId) {
  requireRole(auth, [ROLES.ADMIN_ECOLE, ROLES.ENSEIGNANT]);
  requireSchoolMatch(auth, schoolId);
}

// Périmètre pédagogique du censeur : mêmes droits que le proviseur sauf la finance
// (payments/accounting restent requireAdminEcole strictement).
function requirePedagogicalStaff(auth, schoolId) {
  requireRole(auth, [ROLES.ADMIN_ECOLE, ROLES.CENSEUR]);
  requireSchoolMatch(auth, schoolId);
}

// Le contrôle quotidien des présences/absences revient au surveillant général (confirmé :
// pas les enseignants), avec proviseur/censeur en override comme le reste de la pédagogie.
function requireAttendanceStaff(auth, schoolId) {
  requireRole(auth, [ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL]);
  requireSchoolMatch(auth, schoolId);
}

function requireSuperadmin(auth) {
  requireRole(auth, [ROLES.SUPERADMIN]);
}

function invalidArgument(message) {
  throw new HttpsError('invalid-argument', message);
}

function notFound(message) {
  throw new HttpsError('not-found', message);
}

function failedPrecondition(message) {
  throw new HttpsError('failed-precondition', message);
}

module.exports = {
  requireAuth,
  requireRole,
  requireSchoolMatch,
  requireAdminEcole,
  requireEnseignantOrAdmin,
  requirePedagogicalStaff,
  requireAttendanceStaff,
  requireSuperadmin,
  invalidArgument,
  notFound,
  failedPrecondition,
};

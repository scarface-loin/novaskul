// Logique de l'inscription en ligne d'un établissement (palier gratuit Découverte), séparée de
// Firebase pour être testée : toutes les écritures passent par `deps`.
const { HttpsError } = require('firebase-functions/v2/https');
const { validateSignup, schoolCodeFromName, currentAcademicYear, FREE_TIER_MAX_STUDENTS } = require('./signupValidation');

// Limites de débit : 3 inscriptions par heure et par IP, 20 par heure en tout.
const SIGNUP_PER_IP_PER_HOUR = 3;
const SIGNUP_GLOBAL_PER_HOUR = 20;

function hourStamp(nowMs) {
  return new Date(nowMs).toISOString().slice(0, 13).replace(/\D/g, '');
}

/**
 * deps : {
 *   now(), hashIp(ip),
 *   consumeRateLimit(key, nowMs, limit) → bool,
 *   createUser({ email, password, displayName }) → { uid }   (lève 'auth/email-already-exists'),
 *   deleteUser(uid), setClaims(uid, claims),
 *   newSchoolId() → string, createSchool(schoolId, data),
 *   notify(school) (meilleur effort), log(level, message, extra)
 * }
 * → { schoolId, email } ; lève une HttpsError sinon.
 */
async function handleSignup({ data, auth, ip }, deps) {
  if (auth) throw new HttpsError('failed-precondition', 'Vous êtes déjà connecté à un compte Novaskul.');

  const check = validateSignup(data);
  // Robot probable : même refus qu'une saisie invalide, sans dire pourquoi.
  if (check.spam) throw new HttpsError('invalid-argument', 'Inscription refusée.', { fields: { _form: 'retry' } });
  if (!check.ok) throw new HttpsError('invalid-argument', 'Certains champs sont à corriger.', { fields: check.fields });
  const v = check.value;

  const nowMs = deps.now();
  const hour = hourStamp(nowMs);
  const ipHash = deps.hashIp(ip || 'unknown');
  if (!(await deps.consumeRateLimit(`signup_${ipHash}_${hour}`, nowMs, SIGNUP_PER_IP_PER_HOUR))) {
    throw new HttpsError('resource-exhausted', 'Trop d’inscriptions depuis cette connexion. Réessayez dans une heure.');
  }
  if (!(await deps.consumeRateLimit(`signupglobal_${hour}`, nowMs, SIGNUP_GLOBAL_PER_HOUR))) {
    throw new HttpsError('resource-exhausted', 'Le service d’inscription est très sollicité. Réessayez dans une heure.');
  }

  let user;
  try {
    user = await deps.createUser({ email: v.email, password: v.password, displayName: v.adminName });
  } catch (err) {
    if (err?.code === 'auth/email-already-exists') {
      throw new HttpsError('already-exists', 'Un compte Novaskul existe déjà avec cet e-mail. Connectez-vous.', {
        fields: { email: 'exists' },
      });
    }
    if (err?.code === 'auth/invalid-password') {
      throw new HttpsError('invalid-argument', 'Mot de passe refusé.', { fields: { password: 'too_short' } });
    }
    throw err;
  }

  const schoolId = deps.newSchoolId();
  try {
    await deps.setClaims(user.uid, { role: 'admin_ecole', schoolId });
    await deps.createSchool(schoolId, {
      name: v.schoolName,
      type: v.type,
      ...(v.sections ? { sections: v.sections } : {}),
      ...(v.enseignements ? { enseignements: v.enseignements } : {}),
      code: schoolCodeFromName(v.schoolName),
      address: v.city,
      phone: v.phone,
      maxStudents: FREE_TIER_MAX_STUDENTS,
      currentStudentCount: 0,
      adminEmail: v.email,
      adminName: v.adminName,
      adminUid: user.uid,
      status: 'active',
      academicYear: currentAcademicYear(nowMs),
      plan: { tierId: 'decouverte' },
      source: 'inscription_en_ligne',
      createdBy: user.uid,
      signupIpHash: ipHash,
    });
  } catch (err) {
    // Pas de compte orphelin : l'utilisateur sans établissement est supprimé.
    await deps.deleteUser(user.uid).catch(() => {});
    throw err;
  }

  try {
    await deps.notify({ schoolId, name: v.schoolName, city: v.city, type: v.type, email: v.email, phone: v.phone, adminName: v.adminName });
  } catch (err) {
    deps.log('warn', 'signupSchool: notification non envoyée', { schoolId, error: String(err?.message ?? err) });
  }

  return { schoolId, email: v.email };
}

module.exports = { handleSignup, SIGNUP_PER_IP_PER_HOUR, SIGNUP_GLOBAL_PER_HOUR };

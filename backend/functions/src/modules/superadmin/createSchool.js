const { onCall } = require('firebase-functions/v2/https');
const crypto = require('crypto');
const { db, auth, FieldValue } = require('../../config/admin');
const { REGION, ROLES, SCHOOL_TYPES, MINISTRY_HEADERS, defaultBulletinTemplateConfig } = require('../../config/constants');
const { requireSuperadmin, invalidArgument } = require('../../lib/errors');
const { validateSchoolProfile } = require('../../lib/schoolProfile');
const { writeDefaultPeriods } = require('../../lib/academicPeriods');

function generateTempPassword() {
  return crypto.randomBytes(9).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) + 'Aa1!';
}

// superadmin - Crée l'établissement + le compte admin école (Admin SDK). Les écoles de 50 élèves
// au plus peuvent aussi s'inscrire seules au palier gratuit (modules/signup/signupSchool.js).
exports.createSchool = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);
  const { name, type, code, address, phone, maxStudents, academicYear, adminEmail, adminPassword, ministryHeader, sections, enseignements } = request.data || {};

  if (!name || !type || !SCHOOL_TYPES.includes(type)) {
    invalidArgument("Nom et type d'établissement (primaire, secondaire, superieur) requis.");
  }
  if (!code || typeof code !== 'string') {
    invalidArgument("Un code établissement (utilisé pour les matricules) est requis, ex. 'LBD'.");
  }
  if (!maxStudents || maxStudents <= 0) {
    invalidArgument('Un quota maxStudents positif est requis.');
  }
  if (!academicYear) {
    invalidArgument("L'année scolaire active (ex. '2026-2027') est requise.");
  }
  if (!adminEmail) {
    invalidArgument("L'email du compte admin école est requis.");
  }

  // Profil pédagogique facultatif ici : l'école le renseignera sinon à sa première liste proposée.
  let profile = {};
  if (sections !== undefined) {
    const check = validateSchoolProfile(type, { sections, enseignements });
    if (!check.ok) invalidArgument('Sections ou enseignements invalides.');
    profile = check.value;
  }

  const password = adminPassword || generateTempPassword();

  const userRecord = await auth.createUser({
    email: adminEmail,
    password,
    displayName: `Admin - ${name}`,
  });

  const schoolRef = db.collection('schools').doc();

  try {
    await auth.setCustomUserClaims(userRecord.uid, {
      role: ROLES.ADMIN_ECOLE,
      schoolId: schoolRef.id,
    });

    const batch = db.batch();
    batch.set(schoolRef, {
      name,
      type,
      ...profile,
      code: code.toUpperCase(),
      ministryHeader: ministryHeader || MINISTRY_HEADERS[type],
      address: address || '',
      phone: phone || '',
      logoUrl: null,
      logoStoragePath: null,
      maxStudents,
      currentStudentCount: 0,
      adminEmail,
      adminUid: userRecord.uid,
      status: 'active',
      academicYear,
      bulletinTemplateConfig: defaultBulletinTemplateConfig(type),
      createdBy: request.auth.uid,
      createdAt: FieldValue.serverTimestamp(),
    });
    writeDefaultPeriods(batch, schoolRef, type, academicYear);
    await batch.commit();
  } catch (err) {
    await auth.deleteUser(userRecord.uid).catch(() => {});
    throw err;
  }

  return {
    schoolId: schoolRef.id,
    adminEmail,
    temporaryPassword: adminPassword ? undefined : password,
  };
});

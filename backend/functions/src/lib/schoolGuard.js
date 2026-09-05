const { db } = require('../config/admin');
const { failedPrecondition, notFound } = require('./errors');

// Revérifie systématiquement côté serveur qu'un établissement est actif, même si le custom
// claim du token est encore valide (cf. section 11 : "quotas et permissions systématiquement
// revérifiés côté serveur, jamais uniquement côté client").
async function loadActiveSchoolOrThrow(schoolId) {
  const snap = await db.doc(`schools/${schoolId}`).get();
  if (!snap.exists) {
    notFound("Établissement introuvable.");
  }
  const school = snap.data();
  if (school.status !== 'active') {
    failedPrecondition("Cet établissement est suspendu.");
  }
  return { ref: snap.ref, data: school };
}

module.exports = { loadActiveSchoolOrThrow };

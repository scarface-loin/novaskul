const { db } = require('../config/admin');
const { HttpsError } = require('firebase-functions/v2/https');
const { ROLES } = require('../config/constants');

// Un enseignant ne peut agir que sur les couples classe/matière qui lui sont assignés
// (section 2.2 / 11). L'admin école n'est pas soumis à cette restriction.
async function requireAssignment(auth, schoolId, classId, subjectId) {
  if (auth.token.role === ROLES.ADMIN_ECOLE) return;
  if (auth.token.role !== ROLES.ENSEIGNANT) {
    throw new HttpsError('permission-denied', "Rôle non autorisé.");
  }
  const snap = await db.doc(`schools/${schoolId}/teachers/${auth.uid}`).get();
  if (!snap.exists) {
    throw new HttpsError('permission-denied', "Compte enseignant introuvable.");
  }
  const assignments = snap.data().assignments || [];
  const isAssigned = assignments.some((a) => a.classId === classId && a.subjectId === subjectId);
  if (!isAssigned) {
    throw new HttpsError('permission-denied', "Vous n'êtes pas assigné(e) à cette classe/matière.");
  }
}

module.exports = { requireAssignment };

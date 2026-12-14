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

// Le contrôle des présences revient au surveillant général (+ censeur/proviseur en override),
// SAUF au primaire où ce poste n'existe pas (structure MINEDUB : un directeur/une directrice
// et des enseignants, chacun titulaire d'une classe unique où il enseigne toutes les matières -
// cf. discussion produit du 2026-09-05). Dans ce cas, l'enseignant titulaire fait l'appel de sa
// propre classe, identifiée comme au primaire par sa présence dans `assignedClassIds` (peu
// importe la matière, contrairement à `requireAssignment` qui vérifie un couple classe+matière).
async function requireAttendanceAccess(auth, schoolId, schoolType, classId) {
  const role = auth.token.role;
  if ([ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL].includes(role)) return;
  if (role === ROLES.ENSEIGNANT && schoolType === 'primaire') {
    const snap = await db.doc(`schools/${schoolId}/teachers/${auth.uid}`).get();
    const assignedClassIds = snap.exists ? (snap.data().assignedClassIds || []) : [];
    if (assignedClassIds.includes(classId)) return;
  }
  throw new HttpsError('permission-denied', "Vous n'avez pas le droit de faire l'appel pour cette classe.");
}

// Qui peut saisir les notes d'un couple classe/matière : la direction et le secrétariat
// pédagogique partout ; l'enseignant, et le surveillant général qui enseigne aussi, seulement sur
// leurs affectations.
// `staffAccess` : l'école a ouvert la saisie des notes à tout son personnel d'administration.
function canEnterGrades(role, assignments, classId, subjectId, staffAccess = false) {
  if ([ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SECRETAIRE].includes(role)) return true;
  if (role === ROLES.SURVEILLANT_GENERAL && staffAccess) return true;
  if (role !== ROLES.ENSEIGNANT && role !== ROLES.SURVEILLANT_GENERAL) return false;
  return (assignments || []).some((a) => a.classId === classId && a.subjectId === subjectId);
}

async function requireGradeEntry(auth, schoolId, classId, subjectId) {
  const role = auth?.token?.role;
  let assignments = [];
  if (role === ROLES.ENSEIGNANT || role === ROLES.SURVEILLANT_GENERAL) {
    const snap = await db.doc(`schools/${schoolId}/teachers/${auth.uid}`).get();
    if (!snap.exists) throw new HttpsError('permission-denied', 'Compte enseignant introuvable.');
    assignments = snap.data().assignments || [];
  }
  let staffAccess = false;
  if (role === ROLES.SURVEILLANT_GENERAL) {
    staffAccess = (await db.doc(`schools/${schoolId}`).get()).data()?.staffGradeAccess === true;
  }
  if (!canEnterGrades(role, assignments, classId, subjectId, staffAccess)) {
    throw new HttpsError(
      'permission-denied',
      role === ROLES.ENSEIGNANT || role === ROLES.SURVEILLANT_GENERAL
        ? "Vous n'êtes pas assigné(e) à cette classe/matière."
        : 'Rôle non autorisé.'
    );
  }
}

module.exports = { requireAssignment, requireAttendanceAccess, requireGradeEntry, canEnterGrades };

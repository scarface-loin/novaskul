const { db } = require('../config/admin');

async function resolveTeacherName(schoolId, teacherUid) {
  if (!teacherUid) return null;
  const snap = await db.doc(`schools/${schoolId}/teachers/${teacherUid}`).get();
  if (!snap.exists) return null;
  const t = snap.data();
  return `${t.prenom} ${t.nom}`;
}

module.exports = { resolveTeacherName };

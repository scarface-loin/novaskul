// Sur Firebase, les triggers Firestore (onStudentWritten, onAttendanceWritten) réagissent seuls
// aux écritures. Le serveur autonome (server.js), lui, n'a pas de triggers : il fixe
// INLINE_TRIGGERS=true et les fonctions qui écrivent un élève ou un appel exécutent alors la
// même logique juste après leur écriture. Jamais les deux à la fois, sinon un compteur serait
// modifié deux fois.
function inlineTriggersEnabled() {
  return process.env.INLINE_TRIGGERS === 'true';
}

async function afterStudentWrite(schoolId, before, after) {
  if (!inlineTriggersEnabled()) return;
  await require('../triggers/onStudentWritten').handleStudentWrite(schoolId, before, after);
}

async function afterAttendanceWrite(schoolId, before, after) {
  if (!inlineTriggersEnabled()) return;
  await require('../triggers/onAttendanceWritten').handleAttendanceWrite(schoolId, before, after);
}

module.exports = { inlineTriggersEnabled, afterStudentWrite, afterAttendanceWrite };

const { db } = require('../../config/admin');
const { invalidArgument } = require('../../lib/errors');
const { sumAbsenceHours, disciplineFromHours } = require('../../lib/absenceHours');

// Portée d'un bulletin : 'trimestre' (par défaut, aussi pour les anciens documents sans `scope`)
// ou 'sequence' avec sa séquence. Le suffixe distingue les documents et fichiers stockés.
function parseScope(data) {
  const scope = data?.scope || 'trimestre';
  if (!['sequence', 'trimestre'].includes(scope)) invalidArgument("scope doit être 'sequence' ou 'trimestre'.");
  const sequenceKey = scope === 'sequence' ? data?.sequenceKey : null;
  if (scope === 'sequence' && !sequenceKey) invalidArgument('sequenceKey requis pour un bulletin de séquence.');
  return { scope, sequenceKey, suffix: sequenceKey ? `_${sequenceKey}` : '' };
}

function matchesScope(bulletin, { scope, sequenceKey }) {
  const docScope = bulletin.scope || 'trimestre';
  return docScope === scope && (scope !== 'sequence' || bulletin.sequenceKey === sequenceKey);
}

// Heures d'absence de la classe pour la période, additionnées sur les séquences du bulletin.
async function absenceHoursFor(schoolId, classId, periodId, sequenceKeys) {
  const snap = await db.collection(`schools/${schoolId}/absenceHours`)
    .where('classId', '==', classId).where('periodId', '==', periodId).get();
  return sumAbsenceHours(snap.docs.map((d) => d.data()), sequenceKeys || []);
}

function bulletinDiscipline(hoursByStudentId, studentId, config, manual) {
  return disciplineFromHours(hoursByStudentId.get(studentId), config.champsDiscipline, manual);
}

function bulletinMeta(bulletin) {
  return bulletin.title ? { title: bulletin.title, sequenceLabels: bulletin.sequenceLabels || [] } : undefined;
}

module.exports = { parseScope, matchesScope, absenceHoursFor, bulletinDiscipline, bulletinMeta };

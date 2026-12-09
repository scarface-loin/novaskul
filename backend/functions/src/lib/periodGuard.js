const { db } = require('../config/admin');
const { invalidArgument, notFound } = require('./errors');
const { periodSequences } = require('./academicPeriods');

// Refuse une séquence qui n'appartient pas à la période (ex. seq3 sous le 1er trimestre) :
// sinon la note serait enregistrée mais n'apparaîtrait sur aucun bulletin.
async function requirePeriodSequence(schoolId, periodId, sequenceKey, config) {
  const snap = await db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get();
  if (!snap.exists) notFound('Période introuvable.');
  const sequences = periodSequences(snap.data(), config || {});
  const sequence = sequences.find((s) => s.key === sequenceKey);
  if (!sequence) {
    invalidArgument(`La séquence « ${sequenceKey} » n'appartient pas à cette période (${sequences.map((s) => s.label).join(', ')}).`);
  }
  return sequence;
}

module.exports = { requirePeriodSequence };

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  defaultPeriods,
  periodSequences,
  missingSequenceUpdates,
  validateSequences,
} = require('../src/lib/academicPeriods');

test('defaultPeriods : 3 trimestres de 2 séquences pour le secondaire', () => {
  const periods = defaultPeriods('secondaire', '2026-2027');
  assert.deepEqual(periods.map((p) => p.id), ['t1', 't2', 't3']);
  assert.deepEqual(periods.map((p) => p.label), ['1er trimestre', '2e trimestre', '3e trimestre']);
  assert.deepEqual(periods[1].sequences.map((s) => s.key), ['seq3', 'seq4']);
  assert.equal(periods[2].sequences[1].label, 'Séquence 6');
  assert.equal(periods[0].startDate, '2026-09-07');
  assert.equal(periods[2].endDate, '2027-06-25');
  assert.equal(periods[0].type, 'trimestre');
  assert.equal(periods[0].order, 1);
});

test('defaultPeriods : même découpage au primaire, rien au supérieur', () => {
  assert.equal(defaultPeriods('primaire', '2026-2027').length, 3);
  assert.deepEqual(defaultPeriods('superieur', '2026-2027'), []);
});

test('defaultPeriods : année scolaire illisible → dates nulles', () => {
  const [t1] = defaultPeriods('secondaire', undefined);
  assert.equal(t1.startDate, null);
});

test('periodSequences : séquences de la période, sinon repli sur la config globale', () => {
  const own = periodSequences({ sequences: [{ key: 'seq1', label: 'Séquence 1' }] }, {});
  assert.deepEqual(own, [{ key: 'seq1', label: 'Séquence 1' }]);
  const fallback = periodSequences({ sequences: [] }, { sequencesParPeriode: ['seq1', 'seq2'] });
  assert.deepEqual(fallback, [{ key: 'seq1', label: 'seq1' }, { key: 'seq2', label: 'seq2' }]);
  assert.deepEqual(periodSequences({}, {}), []);
});

test('missingSequenceUpdates : complète seulement les périodes 1 à 3 sans séquences', () => {
  const updates = missingSequenceUpdates([
    { id: 't1', order: 1 },
    { id: 't2', order: 2, sequences: [{ key: 'seq3', label: 'S3' }] },
    { id: 'x', order: 4 },
  ]);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].id, 't1');
  assert.deepEqual(updates[0].sequences.map((s) => s.key), ['seq1', 'seq2']);
});

test('validateSequences : bornes et doublons', () => {
  assert.equal(validateSequences([]).ok, false);
  assert.equal(validateSequences([{ key: 'seq1', label: 'A' }, { key: 'seq1', label: 'B' }]).ok, false);
  assert.equal(validateSequences([{ key: 'Seq 1', label: 'A' }]).ok, false);
  assert.equal(validateSequences([{ key: 'seq1', label: '' }]).ok, false);
  const ok = validateSequences([{ key: 'seq1', label: '  Séquence 1 ' }]);
  assert.deepEqual(ok, { ok: true, value: [{ key: 'seq1', label: 'Séquence 1' }] });
});

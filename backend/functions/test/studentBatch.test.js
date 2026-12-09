const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBatchStudents, checkBatchQuota } = require('../src/lib/studentBatch');

const rejectsWith = (fn, code, message) => assert.throws(fn, (err) => err.code === code && (!message || err.message === message));

test('lot vide ou absent : refusé', () => {
  rejectsWith(() => validateBatchStudents([]), 'invalid-argument');
  rejectsWith(() => validateBatchStudents(undefined), 'invalid-argument');
});

test('plus de 200 élèves : refusé', () => {
  const many = Array.from({ length: 201 }, () => ({ nom: 'N', prenom: 'P' }));
  rejectsWith(() => validateBatchStudents(many), 'invalid-argument');
});

test('ligne sans prénom : refusée avec son numéro', () => {
  rejectsWith(
    () => validateBatchStudents([{ nom: 'A', prenom: 'B' }, { nom: 'MBARGA', prenom: '  ' }]),
    'invalid-argument',
    'Ligne 2 : nom et prénom sont requis.'
  );
});

test('champs inconnus retirés et valeurs nettoyées', () => {
  const [row] = validateBatchStudents([
    { nom: ' MBARGA ', prenom: 'Awa', sexe: 'F', dateNaissance: '2014-03-12', isRepeater: 1, role: 'admin', key: 'k1' },
  ]);
  assert.deepEqual(row, { nom: 'MBARGA', prenom: 'Awa', sexe: 'F', dateNaissance: '2014-03-12', isRepeater: true });
});

test('sexe et date invalides : remplacés par null', () => {
  const [row] = validateBatchStudents([{ nom: 'A', prenom: 'B', sexe: 'X', dateNaissance: 'hier' }]);
  assert.equal(row.sexe, null);
  assert.equal(row.dateNaissance, null);
  assert.equal(row.isRepeater, false);
});

test('quota dépassé : message avec les places restantes', () => {
  rejectsWith(
    () => checkBatchQuota({ currentStudentCount: 40, maxStudents: 50 }, 12),
    'failed-precondition',
    'Il reste 10 places, la liste en contient 12.'
  );
});

test('quota tout juste atteint : accepté', () => {
  assert.doesNotThrow(() => checkBatchQuota({ currentStudentCount: 40, maxStudents: 50 }, 10));
});

test('compteur absent : compté comme 0', () => {
  assert.doesNotThrow(() => checkBatchQuota({ maxStudents: 50 }, 50));
  rejectsWith(() => checkBatchQuota({ maxStudents: 50 }, 51), 'failed-precondition', 'Il reste 50 places, la liste en contient 51.');
});

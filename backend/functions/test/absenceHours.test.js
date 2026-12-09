const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAbsenceEntries, sumAbsenceHours, disciplineFromHours } = require('../src/lib/absenceHours');

const classIds = new Set(['a', 'b']);

test('validateAbsenceEntries : valeurs vides à 0, entiers bornés', () => {
  const ok = validateAbsenceEntries([{ studentId: 'a', justifiees: '', nonJustifiees: 3 }], classIds);
  assert.deepEqual(ok, { ok: true, value: [{ studentId: 'a', justifiees: 0, nonJustifiees: 3 }] });
  assert.equal(validateAbsenceEntries([{ studentId: 'a', justifiees: 201 }], classIds).ok, false);
  assert.equal(validateAbsenceEntries([{ studentId: 'a', justifiees: 1.5 }], classIds).ok, false);
  assert.equal(validateAbsenceEntries([{ studentId: 'a', nonJustifiees: -1 }], classIds).ok, false);
  assert.equal(validateAbsenceEntries([], classIds).ok, false);
});

test('validateAbsenceEntries : élève hors de la classe refusé', () => {
  const r = validateAbsenceEntries([{ studentId: 'z', justifiees: 1 }], classIds);
  assert.deepEqual(r, { ok: false, message: 'Élève absent de cette classe : z' });
});

test('sumAbsenceHours : somme sur les séquences demandées seulement', () => {
  const docs = [
    { studentId: 'a', sequenceKey: 'seq1', justifiees: 2, nonJustifiees: 1 },
    { studentId: 'a', sequenceKey: 'seq2', justifiees: 3, nonJustifiees: 0 },
    { studentId: 'a', sequenceKey: 'seq3', justifiees: 9, nonJustifiees: 9 },
    { studentId: 'b', sequenceKey: 'seq2', justifiees: 0, nonJustifiees: 4 },
  ];
  const sum = sumAbsenceHours(docs, ['seq1', 'seq2']);
  assert.deepEqual(sum.get('a'), { justifiees: 5, nonJustifiees: 1 });
  assert.deepEqual(sum.get('b'), { justifiees: 0, nonJustifiees: 4 });
});

test('disciplineFromHours : champs secondaire et primaire, la saisie manuelle l\'emporte', () => {
  const hours = { justifiees: 5, nonJustifiees: 2 };
  assert.deepEqual(
    disciplineFromHours(hours, ['absencesJustifiees', 'absencesNonJustifiees', 'consignes'], { consignes: 1 }),
    { consignes: 1, absencesJustifiees: 5, absencesNonJustifiees: 2 }
  );
  assert.deepEqual(
    disciplineFromHours(hours, ['absencesTotales', 'absencesNJ'], { absencesNJ: 6 }),
    { absencesTotales: 7, absencesNJ: 6 }
  );
  assert.deepEqual(disciplineFromHours(undefined, ['absencesJustifiees'], undefined), {});
});

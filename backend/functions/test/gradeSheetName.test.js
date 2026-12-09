const test = require('node:test');
const assert = require('node:assert/strict');
const { gradeSheetStudentName } = require('../src/lib/pdf/gradeSheet');

test('fiche de notes : « (R) » après le nom d\'un redoublant', () => {
  assert.equal(gradeSheetStudentName({ nom: 'ETOUNDI', prenom: 'Jean', isRepeater: true }), 'ETOUNDI Jean (R)');
});

test('fiche de notes : nom seul sinon', () => {
  assert.equal(gradeSheetStudentName({ nom: 'MBARGA', prenom: 'Awa' }), 'MBARGA Awa');
});

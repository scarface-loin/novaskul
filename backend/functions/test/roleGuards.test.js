const test = require('node:test');
const assert = require('node:assert/strict');
const { canEnterGrades } = require('../src/lib/teacherGuard');
const { requirePedagogicalStaff, requireBulletinPreparer } = require('../src/lib/errors');

const assigned = [{ classId: '6e-a', subjectId: 'maths' }];

test('canEnterGrades : direction et secrétariat partout, enseignant sur ses affectations', () => {
  for (const role of ['admin_ecole', 'censeur', 'secretaire']) {
    assert.equal(canEnterGrades(role, [], '6e-b', 'fr'), true, role);
  }
  assert.equal(canEnterGrades('enseignant', assigned, '6e-a', 'maths'), true);
  assert.equal(canEnterGrades('enseignant', assigned, '6e-a', 'fr'), false);
  // Un surveillant général qui enseigne aussi saisit ses propres matières, et seulement celles-là.
  assert.equal(canEnterGrades('surveillant_general', assigned, '6e-a', 'maths'), true);
  assert.equal(canEnterGrades('surveillant_general', assigned, '6e-a', 'fr'), false);
  assert.equal(canEnterGrades('surveillant_general', [], '6e-a', 'maths'), false);
  // École qui ouvre les notes à tout le personnel d'administration.
  assert.equal(canEnterGrades('surveillant_general', [], '6e-a', 'maths', true), true);
  assert.equal(canEnterGrades(undefined, [], '6e-a', 'maths'), false);
});

const auth = (role) => ({ uid: 'u', token: { role, schoolId: 's1' } });

test('le secrétariat prépare les bulletins mais ne les confirme pas', () => {
  assert.doesNotThrow(() => requireBulletinPreparer(auth('secretaire'), 's1'));
  assert.doesNotThrow(() => requireBulletinPreparer(auth('censeur'), 's1'));
  assert.throws(() => requireBulletinPreparer(auth('enseignant'), 's1'), { code: 'permission-denied' });
  assert.throws(() => requireBulletinPreparer(auth('secretaire'), 's2'), { code: 'permission-denied' });
  assert.throws(() => requirePedagogicalStaff(auth('secretaire'), 's1'), { code: 'permission-denied' });
});

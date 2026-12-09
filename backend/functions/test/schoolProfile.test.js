const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSchoolProfile } = require('../src/lib/schoolProfile');

test('primaire bilingue : sections en ordre canonique, pas d\'enseignements', () => {
  const r = validateSchoolProfile('primaire', { sections: ['anglophone', 'francophone', 'anglophone'], enseignements: ['technique'] });
  assert.deepEqual(r, { ok: true, value: { sections: ['francophone', 'anglophone'] } });
});

test('secondaire : enseignements requis', () => {
  const r = validateSchoolProfile('secondaire', { sections: ['francophone'] });
  assert.equal(r.ok, false);
  assert.equal(r.fields.enseignements, 'required');
});

test('secondaire valide', () => {
  const r = validateSchoolProfile('secondaire', { sections: ['francophone'], enseignements: ['technique', 'general'] });
  assert.deepEqual(r, { ok: true, value: { sections: ['francophone'], enseignements: ['general', 'technique'] } });
});

test('section inconnue : invalid ; vide : required', () => {
  assert.equal(validateSchoolProfile('primaire', { sections: ['allemand'] }).fields.sections, 'invalid');
  assert.equal(validateSchoolProfile('primaire', { sections: [] }).fields.sections, 'required');
  assert.equal(validateSchoolProfile('primaire', {}).fields.sections, 'required');
  assert.equal(validateSchoolProfile('primaire', null).fields.sections, 'required');
});

test('supérieur : aucun profil', () => {
  assert.deepEqual(validateSchoolProfile('superieur', { sections: ['allemand'] }), { ok: true, value: {} });
});

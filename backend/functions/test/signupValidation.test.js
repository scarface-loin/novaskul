const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSignup, schoolCodeFromName, currentAcademicYear } = require('../src/lib/signupValidation');

const valid = {
  schoolName: '  Collège  bilingue Les Étoiles ',
  type: 'secondaire',
  city: 'Yaoundé',
  adminName: 'Awa Mbarga',
  phone: '6 99 12 34 56',
  email: ' Direction@Exemple.CM ',
  password: 'motdepasse',
  consent: true,
  website: '',
  elapsedMs: 9000,
  sections: ['anglophone', 'francophone'],
  enseignements: ['general'],
};

test('demande valide : champs nettoyés', () => {
  const r = validateSignup(valid);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, {
    schoolName: 'Collège bilingue Les Étoiles',
    type: 'secondaire',
    city: 'Yaoundé',
    adminName: 'Awa Mbarga',
    phone: '+237699123456',
    email: 'direction@exemple.cm',
    password: 'motdepasse',
    sections: ['francophone', 'anglophone'],
    enseignements: ['general'],
  });
});

test('profil pédagogique obligatoire au primaire et au secondaire', () => {
  const r = validateSignup({ ...valid, sections: [], enseignements: ['autre'] });
  assert.deepEqual(r, { ok: false, fields: { sections: 'required', enseignements: 'invalid' } });
  const primaire = validateSignup({ ...valid, type: 'primaire', enseignements: undefined });
  assert.equal(primaire.ok, true);
  assert.equal(primaire.value.enseignements, undefined);
  const sup = validateSignup({ ...valid, type: 'superieur', sections: undefined, enseignements: undefined });
  assert.equal(sup.ok, true);
  assert.equal(sup.value.sections, undefined);
});

test('robots : champ piège ou envoi trop rapide', () => {
  assert.deepEqual(validateSignup({ ...valid, website: 'x' }), { ok: false, spam: true });
  assert.deepEqual(validateSignup({ ...valid, elapsedMs: 500 }), { ok: false, spam: true });
  assert.deepEqual(validateSignup({ ...valid, elapsedMs: undefined }), { ok: false, spam: true });
});

test('erreurs remontées champ par champ', () => {
  const r = validateSignup({ ...valid, schoolName: 'A', type: 'lycee', phone: '123', email: 'pas-un-email', password: 'court', consent: false });
  assert.deepEqual(r, {
    ok: false,
    fields: { schoolName: 'too_short', type: 'invalid', phone: 'invalid', email: 'invalid', password: 'too_short', consent: 'required' },
  });
  assert.deepEqual(validateSignup({ elapsedMs: 9000 }).fields, {
    schoolName: 'required', city: 'required', adminName: 'required', type: 'required',
    phone: 'required', email: 'required', password: 'required', consent: 'required',
  });
  assert.deepEqual(validateSignup(null), { ok: false, fields: { _body: 'invalid' } });
});

test('code établissement : initiales sans les petits mots ni les accents', () => {
  assert.equal(schoolCodeFromName('Collège bilingue Les Étoiles'), 'CBE');
  assert.equal(schoolCodeFromName('École publique de Bastos'), 'EPB');
  assert.equal(schoolCodeFromName('Lycée Général Leclerc de Yaoundé'), 'LGLY');
  assert.equal(schoolCodeFromName('Excellence'), 'EXC');
  assert.equal(schoolCodeFromName('!!'), 'ECO');
});

test('année scolaire : bascule en août', () => {
  assert.equal(currentAcademicYear(Date.UTC(2026, 9, 20)), '2026-2027');
  assert.equal(currentAcademicYear(Date.UTC(2027, 5, 30)), '2026-2027');
  assert.equal(currentAcademicYear(Date.UTC(2027, 7, 1)), '2027-2028');
});

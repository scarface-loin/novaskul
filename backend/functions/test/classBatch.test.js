const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeName, validateSubjects, validateClassesBatch, subjectsToAdd, LIMITS } = require('../src/lib/classBatch');

const subj = (name, coefficient = 2, category = 'Lettres') => ({ name, coefficient, category });
const cls = (name, subjects = [subj('Français'), subj('Anglais'), subj('Mathématiques')]) => ({ name, level: '6e', levelId: 'fr-sec-gen-6e', section: 'francophone', subjects });

test('normalizeName : casse, accents, espaces', () => {
  assert.equal(normalizeName('  6E   a '), '6e a');
  assert.equal(normalizeName('MATHÉMATIQUES'), 'mathematiques');
});

test('lot valide : nombre d\'écritures et champs nettoyés', () => {
  const r = validateClassesBatch([cls('6e A'), { ...cls(' 6e  B '), tuitionAmount: 85000 }], []);
  assert.equal(r.ok, true);
  assert.equal(r.writes, 8);
  assert.equal(r.value[1].name, '6e B');
  assert.equal(r.value[1].tuitionAmount, 85000);
  assert.equal(r.value[0].tuitionAmount, 0);
  assert.deepEqual(r.value[0].subjects[0], { name: 'Français', coefficient: 2, category: 'Lettres' });
});

test('classe déjà existante : refus qui la nomme', () => {
  const r = validateClassesBatch([cls('6E  a')], ['6e A', '5e A']);
  assert.equal(r.ok, false);
  assert.match(r.error, /6e A/);
});

test('doublon dans le lot ou lot vide : refus', () => {
  assert.equal(validateClassesBatch([cls('6e A'), cls('6e a')], []).ok, false);
  assert.equal(validateClassesBatch([], []).ok, false);
  assert.equal(validateClassesBatch('x', []).ok, false);
  assert.equal(validateClassesBatch([cls('   ')], []).ok, false);
});

test('coefficients hors bornes ou non numériques : refus nommant la matière', () => {
  for (const c of [0, 25, 'abc', null]) {
    const r = validateSubjects([subj('Français'), subj('Chimie', c)]);
    assert.equal(r.ok, false, `coef ${c}`);
    assert.match(r.error, /Chimie/);
  }
  assert.equal(validateSubjects([subj('Chimie', '1.5')]).value[0].coefficient, 1.5);
});

test('matière vide, doublon de matière, trop de matières : refus', () => {
  assert.equal(validateSubjects([subj(' ')]).ok, false);
  assert.equal(validateSubjects([subj('SVT'), subj('svt')]).ok, false);
  const many = Array.from({ length: LIMITS.maxSubjectsPerClass + 1 }, (_, i) => subj(`M${i}`));
  assert.equal(validateSubjects(many).ok, false);
});

test('catégorie absente : autres', () => {
  assert.equal(validateSubjects([{ name: 'EPS', coefficient: 1 }]).value[0].category, 'autres');
});

test('trop d\'écritures : il faut créer en plusieurs fois', () => {
  const twelve = Array.from({ length: 12 }, (_, i) => subj(`M${i}`));
  const classes = Array.from({ length: 40 }, (_, i) => cls(`C${i}`, twelve));
  const r = validateClassesBatch(classes, []);
  assert.equal(r.ok, false);
  assert.match(r.error, /plusieurs fois/);
});

test('subjectsToAdd : ignore les matières déjà présentes', () => {
  assert.deepEqual(subjectsToAdd(['Mathématiques'], [subj('mathematiques'), subj('SVT')]).map((s) => s.name), ['SVT']);
});

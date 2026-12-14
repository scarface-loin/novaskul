const test = require('node:test');
const assert = require('node:assert/strict');
const { computeClassResults } = require('../src/lib/gradeCalculations');
const { bulletinPlan, defaultPeriods } = require('../src/lib/academicPeriods');

const subjects = [
  { id: 'maths', name: 'Maths', coefficient: 2, category: 'sciences', order: 1 },
  { id: 'fr', name: 'Français', coefficient: 1, category: 'lettres', order: 2 },
];
const students = [
  { studentId: 'a', fullName: 'A' },
  { studentId: 'b', fullName: 'B' },
  { studentId: 'c', fullName: 'C' },
];

function grades(entries) {
  const map = new Map();
  for (const [student, subject, seq, value] of entries) {
    const key = `${student}::${subject}`;
    if (!map.has(key)) map.set(key, {});
    map.get(key)[seq] = value;
  }
  return map;
}

const byId = (results) => new Map(results.map((r) => [r.studentId, r.computedResults]));

test('bulletin de séquence : moyenne pondérée sur la seule séquence', () => {
  const gradesMap = grades([
    ['a', 'maths', 'seq1', 12], ['a', 'fr', 'seq1', 15], ['a', 'maths', 'seq2', 20],
    ['b', 'maths', 'seq1', 10], ['b', 'fr', 'seq1', 10],
  ]);
  const r = byId(computeClassResults({ students, subjects, gradesMap, config: {}, sequenceKeys: ['seq1'] }));
  assert.equal(r.get('a').moyenneGenerale, (12 * 2 + 15) / 3);
  assert.equal(r.get('a').subjects[0].sequenceValues.length, 1);
  assert.equal(r.get('a').rang, 1);
  assert.equal(r.get('b').rang, 2);
  assert.equal(r.get('c').moyenneGenerale, null);
  assert.equal(r.get('c').rang, null);
  assert.equal(r.get('a').annual, null);
  assert.deepEqual(r.get('a').trimesterBreakdown, []);
});

test('bulletin de trimestre : moyenne des séquences, séquence manquante exclue, ex æquo', () => {
  const gradesMap = grades([
    ['a', 'maths', 'seq1', 10], ['a', 'maths', 'seq2', 14], ['a', 'fr', 'seq1', 12],
    ['b', 'maths', 'seq1', 12], ['b', 'fr', 'seq2', 12],
  ]);
  const r = byId(computeClassResults({ students, subjects, gradesMap, config: {}, sequenceKeys: ['seq1', 'seq2'] }));
  assert.equal(r.get('a').subjects[0].moyenne, 12);
  assert.equal(r.get('a').moyenneGenerale, 12);
  assert.equal(r.get('b').moyenneGenerale, 12);
  assert.equal(r.get('a').rang, 1);
  assert.equal(r.get('b').rang, 1);
});

test('bilan annuel : moyenne des trimestres disponibles', () => {
  const gradesMap = grades([
    ['a', 'maths', 'seq5', 10], ['a', 'fr', 'seq5', 10], ['a', 'maths', 'seq1', 16], ['a', 'fr', 'seq1', 16],
    ['b', 'maths', 'seq5', 14], ['b', 'fr', 'seq6', 14],
  ]);
  const annual = [
    { label: '1er trimestre', sequenceKeys: ['seq1', 'seq2'] },
    { label: '2e trimestre', sequenceKeys: ['seq3', 'seq4'] },
    { label: '3e trimestre', sequenceKeys: ['seq5', 'seq6'] },
  ];
  const r = byId(computeClassResults({ students, subjects, gradesMap, config: {}, sequenceKeys: ['seq5', 'seq6'], annual }));
  assert.equal(r.get('a').moyenneGenerale, 10);
  assert.equal(r.get('a').annual.moyenneGenerale, 13);
  assert.equal(r.get('b').annual.moyenneGenerale, 14);
  assert.equal(r.get('b').annual.rang, 1);
  assert.equal(r.get('a').annual.rang, 2);
  assert.equal(r.get('c').annual.moyenneGenerale, null);
  assert.equal(r.get('a').trimesterBreakdown.length, 3);
  assert.equal(r.get('a').trimesterBreakdown[1].moyenneGenerale, null);
  assert.ok(Number.isFinite(r.get('a').annual.classProfileSnapshot.moyenneClasse));
});

test('bulletinPlan : séquence, trimestre et bilan annuel', () => {
  const periods = defaultPeriods('secondaire', '2026-2027');
  const seq = bulletinPlan(periods, 't1', 'sequence', 'seq2', {});
  assert.deepEqual(seq.sequenceKeys, ['seq2']);
  assert.equal(seq.title, 'Bulletin de la Séquence 2');
  assert.equal(seq.docSuffix, '_seq2');
  assert.equal(seq.annual, null);

  const t1 = bulletinPlan(periods, 't1', 'trimestre', null, {});
  assert.deepEqual(t1.sequenceKeys, ['seq1', 'seq2']);
  assert.equal(t1.title, 'Bulletin du 1er trimestre');
  assert.equal(t1.docSuffix, '');
  assert.equal(t1.annual, null);

  const t3 = bulletinPlan(periods, 't3', 'trimestre', null, {});
  assert.equal(t3.title, 'Bulletin du 3e trimestre et bilan annuel');
  assert.deepEqual(t3.annual.map((a) => a.sequenceKeys), [['seq1', 'seq2'], ['seq3', 'seq4'], ['seq5', 'seq6']]);

  assert.equal(bulletinPlan(periods, 't1', 'sequence', 'seq3', {}).error, 'La séquence « seq3 » n\'appartient pas à cette période.');
  assert.ok(bulletinPlan(periods, 'zz', 'trimestre', null, {}).error);
});

const { addGradeToMap } = require('../src/lib/gradeCalculations');

test('absence non justifiée : compte 0 avec le coefficient ; justifiée : matière exclue', () => {
  const gradesMap = new Map();
  [
    { studentId: 'a', subjectId: 'maths', sequenceKey: 'seq1', value: null, absence: 'non_justifiee', status: 'validee' },
    { studentId: 'a', subjectId: 'fr', sequenceKey: 'seq1', value: 15, status: 'validee' },
    { studentId: 'b', subjectId: 'maths', sequenceKey: 'seq1', value: null, absence: 'justifiee', status: 'validee' },
    { studentId: 'b', subjectId: 'fr', sequenceKey: 'seq1', value: 15, status: 'validee' },
  ].forEach((g) => addGradeToMap(gradesMap, g));
  const r = byId(computeClassResults({ students, subjects, gradesMap, config: {}, sequenceKeys: ['seq1'] }));
  assert.equal(r.get('a').moyenneGenerale, (0 * 2 + 15) / 3);
  assert.deepEqual(r.get('a').subjects[0].sequenceValues, [0]);
  assert.deepEqual(r.get('a').subjects[0].sequenceAbsences, ['non_justifiee']);
  assert.equal(r.get('b').moyenneGenerale, 15);
  assert.equal(r.get('b').subjects[0].moyenne, null);
  assert.deepEqual(r.get('b').subjects[0].sequenceAbsences, ['justifiee']);
});

test("nom de l'enseignant de la matière repris dans les résultats", () => {
  const withTeacher = [{ ...subjects[0], teacherName: 'Paul ESSOMBA' }, subjects[1]];
  const gradesMap = grades([['a', 'maths', 'seq1', 12]]);
  const r = byId(computeClassResults({ students, subjects: withTeacher, gradesMap, config: {}, sequenceKeys: ['seq1'] }));
  assert.equal(r.get('a').subjects[0].teacherName, 'Paul ESSOMBA');
  assert.equal(r.get('a').subjects[1].teacherName, null);
});

test("appréciation par matière avec le barème par défaut quand l'école n'en a pas", () => {
  const gradesMap = grades([['a', 'maths', 'seq1', 14.5], ['a', 'fr', 'seq1', 9]]);
  const r = byId(computeClassResults({ students, subjects, gradesMap, config: { seuilsAppreciation: [] }, sequenceKeys: ['seq1'] }));
  assert.equal(r.get('a').subjects[0].appreciation, 'Bien');
  assert.equal(r.get('a').subjects[1].appreciation, 'Insuffisant');
});

test('plus forte et plus faible moyenne de la classe par matière, et nombre de moyennes', () => {
  const gradesMap = grades([
    ['a', 'maths', 'seq1', 16], ['a', 'fr', 'seq1', 12],
    ['b', 'maths', 'seq1', 8], ['b', 'fr', 'seq1', 10],
    ['c', 'fr', 'seq1', 6],
  ]);
  const results = computeClassResults({ students, subjects, gradesMap, config: {}, sequenceKeys: ['seq1'] });
  const a = byId(results).get('a');
  assert.equal(a.subjects[0].classMax, 16);
  assert.equal(a.subjects[0].classMin, 8);
  assert.equal(a.subjects[1].classMax, 12);
  assert.equal(a.subjects[1].classMin, 6);
  // l'élève sans note en maths reçoit aussi les bornes de la classe, mais pas de rang
  const c = byId(results).get('c');
  assert.equal(c.subjects[0].classMax, undefined);
  // a : 14.67, b : 8.67 -> un seul élève au-dessus de 10 ; c : 6
  assert.equal(results[0].classProfileSnapshot.nombreMoyennes, 1);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildBulletinHtml } = require('../src/lib/pdf/bulletinHtml');

const school = { name: 'Lycée', academicYear: '2026-2027', ministryHeader: {} };
const student = { nom: 'ETO', prenom: 'Steve', matricule: 'M1' };
const classDoc = { name: '6e A' };
const profile = { moyenneClasse: 11, moyenneMax: 15, moyenneMin: 7, tauxReussite: 50, effectif: 2 };
const subject = (values) => ({ subjectId: 'm', name: 'Maths', coefficient: 2, order: 1, sequenceValues: values, moyenne: 12, total: 24, rang: 1 });

function render(meta, computedResults, config = {}) {
  return buildBulletinHtml({
    school, student, classDoc, period: { label: '1er trimestre' },
    computedResults: { effectifClasse: 2, moyenneGenerale: 12, rang: 1, trimesterBreakdown: [], annual: null, ...computedResults },
    classProfileSnapshot: profile, config, meta, discipline: { absencesJustifiees: 3 },
  });
}

test('bulletin de séquence : titre et une seule colonne de note', () => {
  const html = render({ title: 'Bulletin de la Séquence 1', sequenceLabels: ['Séquence 1'] }, { subjects: [subject([12])] });
  assert.match(html, /Bulletin de la Séquence 1/);
  assert.equal((html.match(/<th>Séquence 1<\/th>/g) || []).length, 1);
  assert.doesNotMatch(html, /Annuel/);
  assert.doesNotMatch(html, /MOYENNE ANNUELLE/);
});

test('bulletin du 3e trimestre : bilan annuel', () => {
  const annual = { moyenneGenerale: 13, rang: 1, classProfileSnapshot: profile };
  const trimesterBreakdown = ['1er trimestre', '2e trimestre', '3e trimestre'].map((label) => ({ label, moyenneGenerale: 13, rang: 1, classProfileSnapshot: profile }));
  const html = render(
    { title: 'Bulletin du 3e trimestre et bilan annuel', sequenceLabels: ['Séquence 5', 'Séquence 6'] },
    { subjects: [subject([12, 12])], annual, trimesterBreakdown }
  );
  assert.match(html, /bilan annuel/);
  assert.match(html, /<th>Annuel<\/th>/);
  assert.match(html, /MOYENNE ANNUELLE/);
  assert.match(html, /13\.00 \/ 20/);
});

test('primaire : mêmes titres et colonnes', () => {
  const html = render(
    { title: 'Bulletin du 1er trimestre', sequenceLabels: ['Séquence 1', 'Séquence 2'] },
    { subjects: [subject([12, 12])], domaines: [{ key: 'x', label: 'X', subjects: [subject([12, 12])], moyenne: 12 }] },
    { regroupementParDomaine: true, champsDiscipline: ['absencesTotales'] }
  );
  assert.match(html, /Bulletin du 1er trimestre/);
  assert.match(html, /<th>Séquence 2<\/th>/);
});

test('ancien bulletin sans méta : repli sur la configuration', () => {
  const html = render(undefined, { subjects: [subject([12, 12])] }, { sequencesParPeriode: ['seq1', 'seq2'] });
  assert.match(html, /<th>SEQ1<\/th>/);
});

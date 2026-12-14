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

test('entête : adresse sans téléphone, pas de cercle vide sans logo', () => {
  const html = buildBulletinHtml({
    school: { ...school, address: 'Bastos, Yaoundé', phone: '+237 699 00 00 00', ministryHeader: { ministere_fr: 'Ministère des Enseignements Secondaires', ministere_en: 'Ministry of Secondary Education' } },
    student, classDoc, period: { label: '1er trimestre' },
    computedResults: { effectifClasse: 2, moyenneGenerale: 12, rang: 1, subjects: [subject([12])], trimesterBreakdown: [], annual: null },
    classProfileSnapshot: profile, config: {}, meta: { title: 'Bulletin du 1er trimestre', sequenceLabels: ['Séquence 1'] },
  });
  assert.doesNotMatch(html, /699 00 00 00|Tél/);
  assert.match(html, /Bastos, Yaoundé/);
  assert.doesNotMatch(html, /logo-placeholder/);
  assert.doesNotMatch(html, /dashed #999/);
});

test('discipline : libellés lisibles, pas les clés techniques', () => {
  const html = buildBulletinHtml({
    school, student, classDoc, period: { label: '1er trimestre' },
    computedResults: { effectifClasse: 2, moyenneGenerale: 12, rang: 1, subjects: [subject([12])], trimesterBreakdown: [], annual: null },
    classProfileSnapshot: profile, config: { champsDiscipline: ['absencesJustifiees', 'absencesNonJustifiees', 'blameConduite'] },
    meta: { title: 'Bulletin du 1er trimestre', sequenceLabels: ['Séquence 1'] }, discipline: { absencesJustifiees: 3 },
  });
  assert.match(html, /Absences justifiées \(h\)/);
  assert.match(html, /Blâme de conduite/);
  assert.doesNotMatch(html, />absencesJustifiees</);
});

test('secondaire : les en-têtes des séquences précèdent Moy, comme les cellules', () => {
  const html = buildBulletinHtml({
    school: { ...school, type: 'secondaire' }, student, classDoc, period: { label: '1er trimestre' },
    computedResults: { effectifClasse: 2, moyenneGenerale: 12, rang: 1, subjects: [subject([12, 14])], trimesterBreakdown: [], annual: null },
    classProfileSnapshot: profile, config: {}, meta: { title: 'Bulletin du 1er trimestre', sequenceLabels: ['Séquence 1', 'Séquence 2'] },
  });
  const thead = html.slice(html.indexOf('<thead>', html.indexOf('grades-table')), html.indexOf('</thead>', html.indexOf('grades-table')));
  const order = [...thead.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(order, ['Matières', 'Séquence 1', 'Séquence 2', 'Moy', 'Coef', 'Total', 'Rang', 'Appréciation']);
});

test('secondaire : enseignant, appréciation et absences sur la ligne de matière', () => {
  const s = { ...subject([0, null]), teacherName: 'Paul ESSOMBA', appreciation: 'Passable', sequenceAbsences: ['non_justifiee', 'justifiee'] };
  const html = render(undefined, { subjects: [s] }, { sequencesParPeriode: ['seq1', 'seq2'] });
  assert.match(html, /Paul ESSOMBA/);
  assert.match(html, /<th rowspan="2">Appréciation<\/th>/);
  assert.match(html, /Passable/);
  assert.match(html, /Abs\. NJ/);
  assert.match(html, /Abs\. J/);
});

test('en-tête personnalisé : lignes de l\'école et ligne établissement', () => {
  const { buildBulletinHtml } = require('../src/lib/pdf/bulletinHtml');
  const html = buildBulletinHtml({
    school: {
      name: 'Lycée X',
      bulletinHeader: { fr: ['REPUBLIQUE DU CAMEROUN', 'Paix-Travail-Patrie', '*******', 'REGION DE L\'EXTREME-NORD'], en: ['REPUBLIC OF CAMEROON', 'Peace-Work-Fatherland', '*******', 'FAR-NORTH REGION'], etablissement: 'LYCEE DE KERAWA B.P …… MORA' },
    },
    student: { nom: 'A', prenom: 'B', matricule: 'M1' }, classDoc: { name: '6ème A' }, period: { label: 'T1' },
    computedResults: { subjects: [], effectifClasse: 1 }, config: {}, meta: {}, discipline: {},
  });
  assert.match(html, /REGION DE L&#39;EXTREME-NORD|REGION DE L'EXTREME-NORD/);
  assert.match(html, /FAR-NORTH REGION/);
  assert.match(html, /LYCEE DE KERAWA B\.P/);
  assert.doesNotMatch(html, /<div class="school-name">Lycée X/);
});

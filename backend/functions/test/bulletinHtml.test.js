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

// ---------- Lycée de Kerawa : gabarits 6e/5e (APC) et 4e/3e (disciplines) ----------

const kerawa = { name: 'Lycée de Kerawa', academicYear: '2025-2026', address: 'KERAWA' };
const kSubject = (name, coef, values, extra = {}) => {
  const moyenne = values.filter((v) => v != null).length ? values.filter((v) => v != null).reduce((a, b) => a + b, 0) / values.filter((v) => v != null).length : null;
  return { subjectId: name, name, coefficient: coef, order: 0, sequenceValues: values, sequenceAbsences: values.map(() => null), moyenne, total: moyenne != null ? moyenne * coef : null, rang: 1, classMin: 4, classMax: 17, ...extra };
};
function renderKerawa(className, level, subjects, extra = {}) {
  return buildBulletinHtml({
    school: kerawa, student: { nom: 'ABADJI', prenom: 'Adama', matricule: '241645892', sexe: 'M' },
    classDoc: { name: className, level }, period: { label: '2e trimestre' },
    computedResults: { effectifClasse: 31, moyenneGenerale: 8, rang: 3, subjects, trimesterBreakdown: [], annual: null },
    classProfileSnapshot: { moyenneClasse: 6.013, moyenneMax: 14, moyenneMin: 2, tauxReussite: 11.53, nombreMoyennes: 3, effectif: 31 },
    config: { champsDiscipline: ['absencesJustifiees', 'absencesNonJustifiees', 'consignes', 'exclusions', 'blameConduite'] },
    meta: { title: 'Bulletin scolaire du 2e trimestre', sequenceLabels: ['Séquence 3', 'Séquence 4'] },
    discipline: { absencesJustifiees: 2, absencesNonJustifiees: 5, blameConduite: 'Oui' },
    ...extra,
  });
}
const kSubjects = [kSubject('Mathématiques', 4, [13, 13]), kSubject('Anglais', 3, [6, 6]), kSubject('Informatique', 1, [null, null])];

test('Kerawa 6e/5e : bulletin par compétences avec ligne des totaux', () => {
  const html = renderKerawa('5ème A', '5e', kSubjects);
  assert.match(html, /BULLETIN SCOLAIRE DU 2e TRIMESTRE/);
  assert.match(html, /\[Min - Max\]/);
  assert.match(html, /<th>Cote<\/th>/);
  assert.match(html, /Profil de la classe/);
  assert.match(html, /Nombre de moyennes/);
  // totaux : coefficients 4 + 3 = 7 (Informatique sans note exclue), produits 52 + 18 = 70
  assert.match(html, /<td class="subject-name" colspan="\d+">Totaux<\/td>\s*<td>10\.00<\/td><td>7<\/td><td>70\.00<\/td>/);
  assert.match(html, /Compétences acquises \(CA\)/);
  assert.match(html, /Compétences non acquises \(CNA\)/);
  assert.doesNotMatch(html, /Décisions du conseil de classe/);
});

test('Kerawa 4e/3e : bulletin par disciplines (mention, rang, visa), sans groupes', () => {
  const html = renderKerawa('3ème All', '3e', kSubjects);
  assert.match(html, /Mention/);
  assert.match(html, /Visa/);
  assert.match(html, /Performance pédagogique/);
  assert.doesNotMatch(html, /\[Min - Max\]/);
  assert.doesNotMatch(html, /1er groupe/);
});

test('Kerawa : un niveau inconnu (Form 3, classe libre) garde le gabarit général', () => {
  const html = renderKerawa('Form 3', 'Form 3', kSubjects);
  assert.match(html, /Récapitulatif/);
  assert.doesNotMatch(html, /Performance pédagogique/);
});

test('Kerawa 2nde/1ère/Tle : matières en 1er groupe, 2e groupe et Autres avec sous-totaux (arrêté 92/22)', () => {
  const subjects = [
    kSubject('Mathématiques', 5, [12, 14]), kSubject('Physique', 3, [10, 10]), kSubject('Anglais', 3, [12, 12]),
    kSubject('Éducation physique et sportive', 2, [16, 16]), kSubject('Conduite', 1, [15, 15]),
  ];
  const html = renderKerawa('2nde C1', '2nde', subjects);
  assert.match(html, /<td colspan="\d+">1er groupe<\/td>/);
  assert.match(html, /<td colspan="\d+">2e groupe<\/td>/);
  assert.match(html, /<td colspan="\d+">Autres matières<\/td>/);
  // 1er groupe (série C) : maths 13 x 5 + physique 10 x 3 = 95 sur 8 de coefficient
  assert.match(html, /Total groupe 1<\/td>\s*<td>11\.88<\/td><td>8<\/td><td>95\.00<\/td>/);
  // 2e groupe : anglais 12 x 3 + EPS 16 x 2 = 68 sur 5
  assert.match(html, /Total groupe 2<\/td>\s*<td>13\.60<\/td><td>5<\/td><td>68\.00<\/td>/);
  assert.match(html, /Total autres<\/td>/);
  assert.match(html, /Total général/);
  assert.match(html, /Décisions du conseil de classe/);
  // sans matière « autres », le total porte la mention des deux groupes
  const sansAutres = renderKerawa('Tle D', 'Tle', subjects.slice(0, 4));
  assert.match(sansAutres, /Total \(groupes 1 \+ 2\)/);
  assert.doesNotMatch(sansAutres, /Autres matières/);
});

test('Kerawa : groupes des matières selon la série de la classe', () => {
  const { groupOf, serieOf, disciplineOf, kerawaLayoutFor } = require('../src/lib/pdf/bulletinKerawa');
  const g = (name, cls) => groupOf({ name }, cls);
  assert.equal(serieOf({ name: '2nde C1' }), 'C');
  assert.equal(serieOf({ name: 'Tle A4 Esp' }), 'A4');
  assert.equal(serieOf({ name: '1ère TI' }), 'TI');
  assert.equal(serieOf({ name: 'Tle D' }), 'D');
  assert.equal(serieOf({ name: '2nde All' }), null);
  assert.equal(disciplineOf('Éducation physique et sportive'), 'eps');
  assert.equal(disciplineOf('Physique'), 'physique');
  assert.equal(disciplineOf('SVTEEHB'), 'svt');
  // l'informatique est du 1er groupe en C et D, du 2e en lettres
  assert.equal(g('Informatique', { name: '1ère C' }), '1');
  assert.equal(g('Informatique', { name: '1ère A4' }), '2');
  // la physique est du 1er groupe en C, du 2e en D
  assert.equal(g('Physique', { name: 'Tle C' }), '1');
  assert.equal(g('Physique', { name: 'Tle D' }), '2');
  // SVTEEHB : 1er groupe en 2nde C seulement
  assert.equal(g('SVTEEHB', { name: '2nde C', level: '2nde' }), '1');
  assert.equal(g('SVTEEHB', { name: '1ère C', level: '1ère' }), '2');
  assert.equal(g('Philosophie', { name: 'Tle A4' }), '1');
  assert.equal(g('Philosophie', { name: 'Tle C' }), '2');
  // hors arrêté ou série inconnue : Autres ; un champ `groupe` sur la matière l'emporte
  assert.equal(g('Conduite', { name: 'Tle C' }), 'autres');
  assert.equal(g('Mathématiques', { name: '2nde All' }), 'autres');
  assert.equal(groupOf({ name: 'Mathématiques', groupe: 1 }, { name: '2nde All' }), '1');
  assert.equal(groupOf({ name: 'Conduite', groupe: '2e groupe' }, { name: 'Tle C' }), '2');
  assert.equal(kerawaLayoutFor({ name: '2nde C1' }), 'groupes');
  assert.equal(kerawaLayoutFor({ level: '1ère' }), 'groupes');
  assert.equal(kerawaLayoutFor({ name: 'Tle D' }), 'groupes');
  assert.equal(kerawaLayoutFor({ name: 'Terminale A4' }), 'groupes');
});

test('une autre école, même en 6e, garde le gabarit général', () => {
  const html = buildBulletinHtml({
    school: { ...school, name: 'Lycée Bilingue de Deido' }, student, classDoc: { name: '6e A', level: '6e' }, period: { label: '1er trimestre' },
    computedResults: { effectifClasse: 2, moyenneGenerale: 12, rang: 1, subjects: [subject([12])], trimesterBreakdown: [], annual: null },
    classProfileSnapshot: profile, config: {}, meta: { title: 'Bulletin du 1er trimestre', sequenceLabels: ['Séquence 1'] },
  });
  assert.match(html, /Récapitulatif/);
  assert.doesNotMatch(html, /Totaux|Performance pédagogique/);
});

test('Kerawa : le modèle peut être forcé ou désactivé par la configuration', () => {
  const { usesKerawaModel } = require('../src/lib/pdf/bulletinKerawa');
  assert.equal(usesKerawaModel({ name: 'Lycée de Kerawa' }, {}), true);
  assert.equal(usesKerawaModel({ name: 'Lycée de Kerawa' }, { modele: 'general' }), false);
  assert.equal(usesKerawaModel({ name: 'Autre lycée' }, { modele: 'kerawa' }), true);
  assert.equal(usesKerawaModel({ name: 'Autre lycée' }, {}), false);
});

test('Kerawa : niveau reconnu à partir du niveau ou du nom de la classe', () => {
  const { kerawaLayoutFor } = require('../src/lib/pdf/bulletinKerawa');
  assert.equal(kerawaLayoutFor({ level: '6e' }), 'apc');
  assert.equal(kerawaLayoutFor({ name: '6ème A' }), 'apc');
  assert.equal(kerawaLayoutFor({ name: '5eme B' }), 'apc');
  assert.equal(kerawaLayoutFor({ name: '4ème A' }), 'disciplines');
  assert.equal(kerawaLayoutFor({ name: '3ème All' }), 'disciplines');
  assert.equal(kerawaLayoutFor({ name: '2nde C1' }), 'groupes');
  assert.equal(kerawaLayoutFor({ name: 'Form 3' }), null);
  assert.equal(kerawaLayoutFor({ name: 'Tle D' }), 'groupes');
});

test('Kerawa : barèmes relevés sur les bulletins officiels', () => {
  const { apcGrade, mentionFor } = require('../src/lib/pdf/bulletinKerawa');
  // 6e/5e : moyenne -> [cote, compétence]
  const apc = (v) => { const g = apcGrade(v); return [g.cote, g.comp]; };
  assert.deepEqual(apc(0), ['D', 'CNA']);
  assert.deepEqual(apc(9), ['D', 'CNA']);
  assert.deepEqual(apc(10), ['C', 'CNA']);
  assert.deepEqual(apc(11), ['C', 'CMA']);
  assert.deepEqual(apc(12), ['C+', 'CMA']);
  assert.deepEqual(apc(13), ['C+', 'CA']);
  assert.deepEqual(apc(14), ['B', 'CA']);
  assert.deepEqual(apc(15), ['B+', 'CBA']);
  assert.deepEqual(apc(16), ['A', 'CBA']);
  assert.deepEqual(apc(17), ['A', 'CTBA']);
  assert.deepEqual(apc(2.91), ['D', 'CNA']);
  assert.equal(apcGrade(null), null);
  // 4e/3e : mention de la matière
  const m = (moyenne, extra = {}) => mentionFor({ moyenne, sequenceValues: [moyenne], sequenceAbsences: [null], ...extra });
  assert.equal(m(17), 'A');
  assert.equal(m(16), 'B+');
  assert.equal(m(15), 'B');
  assert.equal(m(14), 'C+');
  assert.equal(m(13), 'C+');
  assert.equal(m(12), 'C');
  assert.equal(m(11), 'C');
  assert.equal(m(10), 'D');
  assert.equal(m(0, { sequenceValues: [0, 0], sequenceAbsences: ['non_justifiee', 'non_justifiee'] }), 'NA');
  assert.equal(m(null), null);
});

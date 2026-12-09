const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const XLSX = require('xlsx');
const {
  fileToGeminiInput, normalizeStudentRows, DOC_REFUSED_MESSAGE, MAX_IMPORT_ROWS, MAX_TEXT_CHARS,
} = require('../src/lib/studentImport');

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function workbookBuffer() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['Liste de la 6e A'], ['Nom', 'Prénom', 'Red.'], ['MBARGA', 'Awa', ''], ['ETOUNDI', 'Jean', 'R'],
  ]), '6e A');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Rien', 'ici']]), 'Notes');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

test('xlsx : chaque feuille devient un CSV précédé de son nom', async () => {
  const result = await fileToGeminiInput(workbookBuffer(), XLSX_MIME, 'liste.xlsx');
  assert.equal(result.kind, 'text');
  assert.match(result.text, /# Feuille : 6e A/);
  assert.match(result.text, /# Feuille : Notes/);
  assert.match(result.text, /MBARGA,Awa/);
  assert.match(result.text, /ETOUNDI,Jean,R/);
});

test('xlsx envoyé en application/octet-stream : reconnu par son extension', async () => {
  const result = await fileToGeminiInput(workbookBuffer(), 'application/octet-stream', 'LISTE.XLSX');
  assert.equal(result.kind, 'text');
  assert.match(result.text, /MBARGA,Awa/);
});

test('csv : texte conservé avec ses accents', async () => {
  const csv = 'Nom;Prénom\nNGO;Éloïse\n';
  const result = await fileToGeminiInput(Buffer.from(csv, 'utf8'), 'text/csv', 'liste.csv');
  assert.equal(result.kind, 'text');
  assert.match(result.text, /Éloïse/);
});

test('docx : une ligne de texte par ligne de tableau', async () => {
  const buffer = fs.readFileSync(path.join(__dirname, 'fixtures', 'liste-6eA.docx'));
  const result = await fileToGeminiInput(buffer, DOCX_MIME, 'liste.docx');
  assert.equal(result.kind, 'text');
  assert.match(result.text, /Liste de la classe de 6e A/);
  assert.match(result.text, /MBARGA \| Awa/);
  assert.match(result.text, /ETOUNDI \| Jean Paul \| R/);
  assert.match(result.text, /NGO BIYONG \| Éloïse/);
});

test('texte trop long : tronqué', async () => {
  const csv = 'x'.repeat(MAX_TEXT_CHARS + 500);
  const result = await fileToGeminiInput(Buffer.from(csv), 'text/csv', 'gros.csv');
  assert.equal(result.text.length, MAX_TEXT_CHARS);
});

test('image et PDF : envoyés tels quels', async () => {
  assert.deepEqual(await fileToGeminiInput(Buffer.from('x'), 'image/jpeg', 'photo.jpg'), { kind: 'file', mimeType: 'image/jpeg' });
  assert.deepEqual(await fileToGeminiInput(Buffer.from('x'), 'application/pdf', 'liste.pdf'), { kind: 'file', mimeType: 'application/pdf' });
});

test('ancien Word .doc : refusé avec un message clair', async () => {
  await assert.rejects(
    fileToGeminiInput(Buffer.from('x'), 'application/msword', 'liste.doc'),
    (err) => err.code === 'invalid-argument' && err.message === DOC_REFUSED_MESSAGE
  );
});

test('type inconnu : refusé', async () => {
  await assert.rejects(
    fileToGeminiInput(Buffer.from('x'), 'application/zip', 'archive.zip'),
    (err) => err.code === 'invalid-argument'
  );
});

test('normalisation : casse, espaces, sexe et score borné', () => {
  const [row] = normalizeStudentRows([{ nom: ' mbarga ', prenom: 'awa  marie', sexe: 'f', confidenceScore: 1.4 }]);
  assert.deepEqual(row, {
    nom: 'MBARGA', prenom: 'Awa Marie', sexe: 'F', dateNaissance: null, isRepeater: false, confidenceScore: 1,
  });
});

test('normalisation : valeurs inconnues remplacées par null', () => {
  const [row] = normalizeStudentRows([{ nom: 'Ngo', prenom: 'Éloïse', sexe: 'X', dateNaissance: '12/03/2014', isRepeater: 'oui' }]);
  assert.equal(row.sexe, null);
  assert.equal(row.dateNaissance, null);
  assert.equal(row.isRepeater, true);
  assert.equal(row.confidenceScore, 0);
  assert.equal(row.prenom, 'Éloïse');
});

test('normalisation : date ISO gardée, ligne à moitié remplie gardée, ligne vide retirée', () => {
  const rows = normalizeStudentRows([
    { nom: 'Etoundi', prenom: 'Jean', dateNaissance: '2014-03-12' },
    { nom: 'NGO' },
    { nom: '  ', prenom: '' },
    null,
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].dateNaissance, '2014-03-12');
  assert.deepEqual([rows[1].nom, rows[1].prenom], ['NGO', '']);
});

test('normalisation : plafonnée à 200 lignes', () => {
  const many = Array.from({ length: 250 }, (_, i) => ({ nom: `N${i}`, prenom: 'P' }));
  assert.equal(normalizeStudentRows(many).length, MAX_IMPORT_ROWS);
  assert.equal(MAX_IMPORT_ROWS, 200);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { canRead, canWrite, MAX_IMAGE_BYTES } = require('../src/lib/fileAccess');

const user = (uid, role, schoolId) => ({ uid, token: { role, schoolId } });
const admin = user('a1', 'admin_ecole', 's1');
const censeur = user('c1', 'censeur', 's1');
const sg = user('g1', 'surveillant_general', 's1');
const prof = user('p1', 'enseignant', 's1');
const autreEcole = user('a2', 'admin_ecole', 's2');
const superadmin = user('x', 'superadmin');
const image = { contentType: 'image/jpeg', size: 200_000 };

test('logo : lecture publique, écriture super-admin seulement', () => {
  assert.equal(canRead(null, 'schools/s1/logo/logo.png'), true);
  assert.equal(canWrite(superadmin, 'schools/s1/logo/logo.png', image), true);
  assert.equal(canWrite(admin, 'schools/s1/logo/logo.png', image), false);
});

test('pièces d\'inscription : direction de l\'école, images seulement', () => {
  const path = 'schools/s1/students/e1/documents/acte.jpg';
  assert.equal(canWrite(admin, path, image), true);
  assert.equal(canWrite(censeur, path, image), true);
  assert.equal(canWrite(prof, path, image), false);
  assert.equal(canWrite(autreEcole, path, image), false);
  assert.equal(canWrite(admin, path, { contentType: 'application/pdf', size: 1000 }), false);
  assert.equal(canWrite(admin, path, { contentType: 'image/png', size: MAX_IMAGE_BYTES }), false);
  assert.equal(canRead(prof, path), false);
});

test('fiches de notes scannées : l\'enseignant dans son propre dossier', () => {
  assert.equal(canWrite(prof, 'schools/s1/gradeSheetScans/p1/f.jpg', image), true);
  assert.equal(canWrite(prof, 'schools/s1/gradeSheetScans/autre/f.jpg', image), false);
  assert.equal(canRead(admin, 'schools/s1/gradeSheetScans/p1/f.jpg'), true);
  assert.equal(canRead(censeur, 'schools/s1/gradeSheetScans/p1/f.jpg'), false);
});

test('fiches d\'appel : surveillant et enseignant dans leur dossier, direction partout', () => {
  assert.equal(canWrite(sg, 'schools/s1/attendanceScans/g1/a.jpg', image), true);
  assert.equal(canWrite(sg, 'schools/s1/attendanceScans/p1/a.jpg', image), false);
  assert.equal(canRead(censeur, 'schools/s1/attendanceScans/p1/a.jpg'), true);
});

test('bulletins : lecture direction, jamais d\'écriture client', () => {
  assert.equal(canRead(admin, 'schools/s1/bulletins/t1/e1.pdf'), true);
  assert.equal(canRead(censeur, 'schools/s1/classBulletins/t1/6e-a.pdf'), true);
  assert.equal(canRead(prof, 'schools/s1/bulletins/t1/e1.pdf'), false);
  assert.equal(canRead(autreEcole, 'schools/s1/bulletins/t1/e1.pdf'), false);
  assert.equal(canWrite(admin, 'schools/s1/bulletins/t1/e1.pdf', { contentType: 'application/pdf', size: 10 }), false);
});

test('chemins inconnus ou piégés : refusés', () => {
  assert.equal(canRead(superadmin, 'autre/chose.txt'), false);
  assert.equal(canRead(admin, 'schools/s1/bulletins/../../s2/bulletins/x.pdf'), false);
  assert.equal(canWrite(prof, 'schools/s1/gradeSheetScans/p1/../p2/f.jpg', image), false);
  assert.equal(canWrite(null, 'schools/s1/logo/logo.png', image), false);
  assert.equal(canRead(admin, 42), false);
});

test('secrétaire pédagogique : scanne dans son dossier, lit les bulletins', () => {
  const secretaire = user('sp1', 'secretaire', 's1');
  assert.equal(canWrite(secretaire, 'schools/s1/gradeSheetScans/sp1/f.jpg', image), true);
  assert.equal(canWrite(secretaire, 'schools/s1/gradeSheetScans/p1/f.jpg', image), false);
  assert.equal(canRead(secretaire, 'schools/s1/gradeSheetScans/sp1/f.jpg'), true);
  assert.equal(canWrite(censeur, 'schools/s1/gradeSheetScans/c1/f.jpg', image), true);
  assert.equal(canRead(secretaire, 'schools/s1/bulletins/t1_seq1/e1.pdf'), true);
  assert.equal(canRead(secretaire, 'schools/s1/classBulletins/6a_t1.pdf'), true);
  assert.equal(canRead(secretaire, 'schools/s2/bulletins/t1/e1.pdf'), false);
  assert.equal(canWrite(secretaire, 'schools/s1/bulletins/t1/e1.pdf', { contentType: 'application/pdf', size: 10 }), false);
});

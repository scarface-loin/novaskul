const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireEnseignantOrAdmin, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { requireAssignment } = require('../../lib/teacherGuard');
const { buildEmptyGradeSheetPdf, gradeSheetStudentName } = require('../../lib/pdf/gradeSheet');
const { buildQrPngBuffer } = require('../../lib/pdf/assets');
const { sign, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');

// enseignant / admin_ecole - Fiche de notes vierge à imprimer (section 9.2, repris de CENAJES).
// Une fiche = une séquence (seq1, seq2, comp...), pas la période entière : le pipeline de scan
// IA (processScannedGradeSheet/submitValidatedGrades) traite les notes séquence par séquence,
// donc une fiche à colonnes multiples n'aurait pas de correspondance claire lors du scan.
// Un QR identifiant école/classe/matière/période/séquence est imprimé sur la fiche (voir
// CHANGELOG-BACKEND.md) - le décodage automatique depuis la photo scannée n'est pas encore
// implémenté, mais le jeton est déjà signé et prêt pour cet usage futur.
exports.generateEmptyGradeSheet = onCall({ region: REGION, secrets: [BULLETIN_SIGNING_SECRET] }, async (request) => {
  const { schoolId, classId, subjectId, periodId, sequenceKey } = request.data || {};
  requireEnseignantOrAdmin(request.auth, schoolId);
  if (!classId || !subjectId || !periodId || !sequenceKey) {
    invalidArgument('classId, subjectId, periodId et sequenceKey requis.');
  }
  await requireAssignment(request.auth, schoolId, classId, subjectId);

  const [schoolSnap, classSnap, subjectSnap, periodSnap, studentsSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/classes/${classId}`).get(),
    db.doc(`schools/${schoolId}/classes/${classId}/subjects/${subjectId}`).get(),
    db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get(),
    db.collection(`schools/${schoolId}/students`).where('classId', '==', classId).where('status', '==', 'inscrit').get(),
  ]);

  if (!schoolSnap.exists) notFound('Établissement introuvable.');
  if (!classSnap.exists || !subjectSnap.exists || !periodSnap.exists) notFound('Classe, matière ou période introuvable.');

  const school = schoolSnap.data();
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
  const config = school.bulletinTemplateConfig || {};

  if (!(config.sequencesParPeriode || []).includes(sequenceKey)) {
    invalidArgument(`sequenceKey doit être l'une de : ${(config.sequencesParPeriode || []).join(', ')}.`);
  }

  const students = studentsSnap.docs
    .map((d) => ({ studentId: d.id, fullName: gradeSheetStudentName(d.data()) }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const token = sign({ s: schoolId, c: classId, sub: subjectId, p: periodId, sk: sequenceKey });
  const qrPngBytes = await buildQrPngBuffer(token);

  const pdfBuffer = await buildEmptyGradeSheetPdf({
    school,
    className: classSnap.data().name,
    subjectName: subjectSnap.data().name,
    periodLabel: periodSnap.data().label,
    sequenceLabel: sequenceKey,
    students,
    qrPngBytes,
  });

  return {
    fileName: `fiche-notes-${classSnap.data().name}-${subjectSnap.data().name}-${sequenceKey}.pdf`,
    pdfBase64: pdfBuffer.toString('base64'),
  };
});

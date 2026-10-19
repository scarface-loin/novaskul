const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { buildBulletinHtml } = require('../../lib/pdf/bulletinHtml');
const { renderSingleHtmlToPdf } = require('../../lib/pdf/renderPdf');
const { fetchLogoDataUri, buildQrDataUri } = require('../../lib/pdf/assets');
const { resolveTeacherName } = require('../../lib/teacherLookup');
const { sign, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');
const { verifyBulletinUrl } = require('../../lib/functionsUrl');

// admin_ecole - Génère un PDF individuel de PRÉVISUALISATION pour un élève (section 10.4,
// étape 3). Le bulletin reste `brouillon` : rien n'est stocké dans Storage à cette étape,
// seul confirmAndStoreBulletins persiste les PDF définitifs. Inclut déjà le logo de
// l'établissement et le QR code de vérification, afin que la prévisualisation soit fidèle au
// PDF final stocké.
exports.generateBulletinPDF = onCall({ region: REGION, memory: '1GiB', timeoutSeconds: 120, secrets: [BULLETIN_SIGNING_SECRET] }, async (request) => {
  const { schoolId, studentId, periodId, discipline, travail, decision } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!studentId || !periodId) invalidArgument('studentId et periodId requis.');

  const [schoolSnap, studentSnap, bulletinSnap, periodSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/students/${studentId}`).get(),
    db.doc(`schools/${schoolId}/bulletins/${studentId}_${periodId}`).get(),
    db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get(),
  ]);

  if (!schoolSnap.exists) notFound('Établissement introuvable.');
  const school = schoolSnap.data();
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');

  if (!studentSnap.exists) notFound('Élève introuvable.');
  if (!bulletinSnap.exists) {
    failedPrecondition('Les résultats de la classe doivent être calculés (computeClassResults) avant de générer un bulletin.');
  }

  const student = studentSnap.data();
  const classSnap = await db.doc(`schools/${schoolId}/classes/${student.classId}`).get();
  const bulletin = bulletinSnap.data();
  const classDoc = classSnap.data();

  const [logoDataUri, classTeacherName] = await Promise.all([
    fetchLogoDataUri(school.logoStoragePath),
    resolveTeacherName(schoolId, classDoc.classTeacherUid),
  ]);
  const token = sign({ s: schoolId, st: studentId, p: periodId, b: `${studentId}_${periodId}` });
  const qrDataUri = await buildQrDataUri(verifyBulletinUrl(token));

  const html = buildBulletinHtml({
    school,
    student,
    classDoc,
    period: periodSnap.data(),
    computedResults: bulletin.computedResults,
    classProfileSnapshot: bulletin.classProfileSnapshot,
    config: school.bulletinTemplateConfig || {},
    discipline,
    travail,
    decision,
    classTeacherName,
    logoDataUri,
    qrDataUri,
  });

  const pdfBuffer = await renderSingleHtmlToPdf(html);

  return {
    fileName: `bulletin-${student.matricule}-${periodId}.pdf`,
    pdfBase64: pdfBuffer.toString('base64'),
  };
});

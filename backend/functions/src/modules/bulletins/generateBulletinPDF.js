const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireBulletinPreparer, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { buildBulletinHtml } = require('../../lib/pdf/bulletinHtml');
const { renderSingleHtmlToPdf } = require('../../lib/pdf/renderPdf');
const { fetchLogoDataUri, buildQrDataUri } = require('../../lib/pdf/assets');
const { resolveTeacherName } = require('../../lib/teacherLookup');
const { sign, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');
const { verifyBulletinUrl } = require('../../lib/functionsUrl');
const { parseScope, absenceHoursFor, bulletinDiscipline, bulletinMeta } = require('./bulletinScope');

// Direction et secrétariat - Génère un PDF individuel de PRÉVISUALISATION pour un élève (section 10.4,
// étape 3). Le bulletin reste `brouillon` : rien n'est stocké dans Storage à cette étape,
// seul confirmAndStoreBulletins persiste les PDF définitifs. Inclut déjà le logo de
// l'établissement et le QR code de vérification, afin que la prévisualisation soit fidèle au
// PDF final stocké.
exports.generateBulletinPDF = onCall({ region: REGION, memory: '1GiB', timeoutSeconds: 120, secrets: [BULLETIN_SIGNING_SECRET] }, async (request) => {
  const { schoolId, studentId, periodId, discipline, travail, decision } = request.data || {};
  requireBulletinPreparer(request.auth, schoolId);
  if (!studentId || !periodId) invalidArgument('studentId et periodId requis.');
  const { suffix } = parseScope(request.data);
  const bulletinId = `${studentId}_${periodId}${suffix}`;

  const [schoolSnap, studentSnap, bulletinSnap, periodSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/students/${studentId}`).get(),
    db.doc(`schools/${schoolId}/bulletins/${bulletinId}`).get(),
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

  const config = school.bulletinTemplateConfig || {};
  const [logoDataUri, classTeacherName, hours] = await Promise.all([
    fetchLogoDataUri(school.logoStoragePath),
    resolveTeacherName(schoolId, classDoc.classTeacherUid),
    absenceHoursFor(schoolId, student.classId, periodId, bulletin.sequenceKeys),
  ]);
  const token = sign({ s: schoolId, st: studentId, p: periodId, b: bulletinId });
  const qrDataUri = await buildQrDataUri(verifyBulletinUrl(token));

  const html = buildBulletinHtml({
    school,
    student,
    classDoc,
    period: periodSnap.data(),
    computedResults: bulletin.computedResults,
    classProfileSnapshot: bulletin.classProfileSnapshot,
    config,
    meta: bulletinMeta(bulletin),
    discipline: bulletinDiscipline(hours, studentId, config, discipline),
    travail,
    decision,
    classTeacherName,
    logoDataUri,
    qrDataUri,
  });

  const pdfBuffer = await renderSingleHtmlToPdf(html);

  return {
    fileName: `bulletin-${student.matricule}-${periodId}${suffix}.pdf`,
    pdfBase64: pdfBuffer.toString('base64'),
  };
});

const { onCall } = require('firebase-functions/v2/https');
const { db, storage, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, failedPrecondition } = require('../../lib/errors');
const { buildBulletinHtml } = require('../../lib/pdf/bulletinHtml');
const { withBrowser, htmlToPdfBuffer, mergePdfBuffers } = require('../../lib/pdf/renderPdf');
const { fetchLogoDataUri, buildQrDataUri } = require('../../lib/pdf/assets');
const { resolveTeacherName } = require('../../lib/teacherLookup');
const { sign, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');
const { verifyBulletinUrl } = require('../../lib/functionsUrl');
const { parseScope, matchesScope, absenceHoursFor, bulletinDiscipline, bulletinMeta } = require('./bulletinScope');

// admin_ecole - Stocke définitivement chaque bulletin individuel confirmé, puis fusionne
// l'ensemble des bulletins de la classe en un seul PDF consolidé (section 10.4, étape 5).
// Mémoire/délai augmentés car Puppeteer + fusion de nombreux PDF peuvent être coûteux pour
// une classe chargée.
exports.confirmAndStoreBulletins = onCall({ region: REGION, memory: '1GiB', timeoutSeconds: 300, secrets: [BULLETIN_SIGNING_SECRET] }, async (request) => {
  const { schoolId, classId, periodId, disciplineByStudentId, travailByStudentId, decisionByStudentId } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!classId || !periodId) invalidArgument('classId et periodId requis.');
  const target = parseScope(request.data);

  const [schoolSnap, classSnap, periodSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/classes/${classId}`).get(),
    db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get(),
  ]);
  if (!schoolSnap.exists) invalidArgument('Établissement introuvable.');
  const school = schoolSnap.data();
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
  const classDoc = classSnap.data();
  const period = periodSnap.data();
  const config = school.bulletinTemplateConfig || {};

  const draftsSnap = await db.collection(`schools/${schoolId}/bulletins`)
    .where('classId', '==', classId)
    .where('periodId', '==', periodId)
    .where('status', '==', 'brouillon')
    .get();
  // Seulement les bulletins de la portée demandée (séquence ou trimestre).
  const bulletinDocs = draftsSnap.docs.filter((d) => matchesScope(d.data(), target));

  if (bulletinDocs.length === 0) {
    failedPrecondition('Aucun bulletin en brouillon à confirmer pour cette classe/période. Lancez computeClassResults au préalable.');
  }

  const studentIds = bulletinDocs.map((d) => d.data().studentId);
  const studentSnaps = await db.getAll(...studentIds.map((id) => db.doc(`schools/${schoolId}/students/${id}`)));
  const studentsById = new Map(studentSnaps.map((s) => [s.id, s.data()]));

  const [logoDataUri, classTeacherName, hours] = await Promise.all([
    fetchLogoDataUri(school.logoStoragePath),
    resolveTeacherName(schoolId, classDoc.classTeacherUid),
    absenceHoursFor(schoolId, classId, periodId, bulletinDocs[0].data().sequenceKeys),
  ]);

  const bucket = storage.bucket();
  const pdfBuffers = [];
  const updates = [];

  await withBrowser(async (browser) => {
    for (const bulletinDoc of bulletinDocs) {
      const bulletin = bulletinDoc.data();
      const student = studentsById.get(bulletin.studentId);
      if (!student) continue;

      const token = sign({ s: schoolId, st: bulletin.studentId, p: periodId, b: bulletinDoc.id });
      const qrDataUri = await buildQrDataUri(verifyBulletinUrl(token));

      const html = buildBulletinHtml({
        school,
        student,
        classDoc,
        period,
        computedResults: bulletin.computedResults,
        classProfileSnapshot: bulletin.classProfileSnapshot,
        config,
        meta: bulletinMeta(bulletin),
        discipline: bulletinDiscipline(hours, bulletin.studentId, config, disciplineByStudentId?.[bulletin.studentId]),
        travail: travailByStudentId?.[bulletin.studentId],
        decision: decisionByStudentId?.[bulletin.studentId],
        classTeacherName,
        logoDataUri,
        qrDataUri,
      });

      const pdfBuffer = await htmlToPdfBuffer(browser, html);
      pdfBuffers.push(pdfBuffer);

      const storagePath = `schools/${schoolId}/bulletins/${periodId}${target.suffix}/${bulletin.studentId}.pdf`;
      await bucket.file(storagePath).save(pdfBuffer, { contentType: 'application/pdf' });

      updates.push({ ref: bulletinDoc.ref, storagePath });
    }
  });

  const batch = db.batch();
  updates.forEach(({ ref, storagePath }) => {
    batch.update(ref, {
      status: 'confirme',
      pdfStoragePath: storagePath,
      confirmedAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();

  const mergedBuffer = await mergePdfBuffers(pdfBuffers);
  const classBulletinPath = `schools/${schoolId}/classBulletins/${classId}_${periodId}${target.suffix}.pdf`;
  await bucket.file(classBulletinPath).save(mergedBuffer, { contentType: 'application/pdf' });

  await db.doc(`schools/${schoolId}/classBulletins/${classId}_${periodId}${target.suffix}`).set({
    classId,
    periodId,
    scope: target.scope,
    sequenceKey: target.sequenceKey,
    title: bulletinDocs[0].data().title || null,
    pdfStoragePath: classBulletinPath,
    studentCount: updates.length,
    generatedAt: FieldValue.serverTimestamp(),
  });

  return {
    classId,
    periodId,
    scope: target.scope,
    sequenceKey: target.sequenceKey,
    studentCount: updates.length,
    classBulletinStoragePath: classBulletinPath,
  };
});

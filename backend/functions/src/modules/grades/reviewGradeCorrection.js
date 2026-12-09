const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Approuve ou rejette une demande de correction de note (requestGradeCorrection).
// Toujours l'admin école qui tranche, même si c'est un enseignant qui a soumis la demande -
// contrôle à quatre yeux minimal sur une modification de note déjà validée. En cas
// d'approbation, la note est corrigée immédiatement ; si un bulletin avait déjà été calculé
// pour cette période, il est marqué `staleAfterCorrection` plutôt que silencieusement laissé
// avec des résultats désormais faux - il faudra relancer computeClassResults pour cette classe.
exports.reviewGradeCorrection = onCall({ region: REGION }, async (request) => {
  const { schoolId, requestId, decision, reviewNote } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!requestId || !['approuvee', 'rejetee'].includes(decision)) {
    invalidArgument("requestId et decision ('approuvee' ou 'rejetee') requis.");
  }

  const requestRef = db.doc(`schools/${schoolId}/gradeCorrectionRequests/${requestId}`);
  const requestSnap = await requestRef.get();
  if (!requestSnap.exists) notFound('Demande de correction introuvable.');
  const correctionRequest = requestSnap.data();

  if (correctionRequest.status !== 'en_attente') {
    failedPrecondition('Cette demande a déjà été traitée.');
  }

  await requestRef.update({
    status: decision,
    reviewedBy: request.auth.uid,
    reviewNote: reviewNote || null,
    reviewedAt: FieldValue.serverTimestamp(),
  });

  if (decision === 'approuvee') {
    const gradeRef = db.doc(`schools/${schoolId}/grades/${correctionRequest.gradeId}`);
    await gradeRef.update({
      value: correctionRequest.requestedValue,
      correctedFrom: correctionRequest.currentValue,
      correctedAt: FieldValue.serverTimestamp(),
      correctedBy: request.auth.uid,
      correctionRequestId: requestId,
    });

    // Bulletins touchés : ceux de la période (séquence et trimestre) et tout bilan annuel de l'élève.
    const bulletinsSnap = await db.collection(`schools/${schoolId}/bulletins`)
      .where('studentId', '==', correctionRequest.studentId).get();
    const stale = bulletinsSnap.docs.filter((d) => {
      const b = d.data();
      return b.periodId === correctionRequest.periodId || Boolean(b.computedResults?.annual);
    });
    if (stale.length > 0) {
      const batch = db.batch();
      stale.forEach((d) => batch.update(d.ref, { staleAfterCorrection: true }));
      await batch.commit();
    }
  }

  return { requestId, status: decision };
});

const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Enregistre un paiement de salaire -> écriture automatique en dépense (section 7)
exports.recordSalaryPayment = onCall({ region: REGION }, async (request) => {
  const { schoolId, staffId, month, amount } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!staffId || !month || !amount || amount <= 0) {
    invalidArgument('staffId, month et amount (positif) requis.');
  }

  const staffSnap = await db.doc(`schools/${schoolId}/staff/${staffId}`).get();
  if (!staffSnap.exists) notFound('Membre du personnel introuvable.');
  const staff = staffSnap.data();

  const salaryPaymentRef = db.collection(`schools/${schoolId}/salaryPayments`).doc();
  const entryRef = db.collection(`schools/${schoolId}/accountingEntries`).doc();

  await db.runTransaction(async (transaction) => {
    transaction.set(salaryPaymentRef, {
      staffId,
      month,
      amount,
      paidAt: FieldValue.serverTimestamp(),
      status: 'paye',
    });
    transaction.set(entryRef, {
      type: 'depense',
      category: 'salaire',
      amount,
      description: `Salaire ${month} - ${staff.nom} ${staff.prenom} (${staff.fonction})`,
      date: FieldValue.serverTimestamp(),
      relatedPaymentId: salaryPaymentRef.id,
    });
  });

  return { salaryPaymentId: salaryPaymentRef.id };
});

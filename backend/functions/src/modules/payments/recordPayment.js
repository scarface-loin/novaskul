const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { nextReceiptNumber } = require('../../lib/matricule');
const { buildReceiptPdf } = require('../../lib/pdf/receipt');

const PAYMENT_METHODS = ['especes', 'mtn_momo', 'orange_money', 'virement'];

// admin_ecole - Enregistre un paiement de pension (section 6). Dans une seule transaction :
// numéro de reçu séquentiel, mise à jour de totalPaid/balanceDue sur la fiche élève, et
// écriture automatique en recette dans /accountingEntries (choix explicitement permis par
// le cahier des charges : "trigger ou transaction" - la transaction est préférée ici pour
// une cohérence immédiate et sans risque de double-exécution).
exports.recordPayment = onCall({ region: REGION }, async (request) => {
  const { schoolId, studentId, amount, installmentLabel, paymentMethod } = request.data || {};
  requireAdminEcole(request.auth, schoolId);

  if (!studentId || !amount || amount <= 0) invalidArgument('studentId et amount (positif) requis.');
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    invalidArgument(`paymentMethod doit être l'un de : ${PAYMENT_METHODS.join(', ')}.`);
  }

  const studentRef = db.doc(`schools/${schoolId}/students/${studentId}`);
  const paymentRef = studentRef.collection('payments').doc();
  const entryRef = db.collection(`schools/${schoolId}/accountingEntries`).doc();

  const result = await db.runTransaction(async (transaction) => {
    const [schoolSnap, studentSnap] = await Promise.all([
      transaction.get(db.doc(`schools/${schoolId}`)),
      transaction.get(studentRef),
    ]);
    if (!schoolSnap.exists) notFound('Établissement introuvable.');
    const school = schoolSnap.data();
    if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');

    if (!studentSnap.exists) notFound('Élève introuvable.');
    const student = studentSnap.data();
    if (student.status !== 'inscrit') failedPrecondition("Impossible d'enregistrer un paiement pour un élève désinscrit.");

    const classSnap = await transaction.get(db.doc(`schools/${schoolId}/classes/${student.classId}`));
    const tuitionAmount = classSnap.exists ? (classSnap.data().tuitionAmount || 0) : 0;

    const receiptNumber = await nextReceiptNumber(transaction, db, schoolId);

    transaction.set(paymentRef, {
      amount,
      installmentLabel: installmentLabel || '',
      paymentMethod,
      receiptNumber,
      recordedBy: request.auth.uid,
      paidAt: FieldValue.serverTimestamp(),
    });

    const newTotalPaid = (student.totalPaid || 0) + amount;
    const newBalanceDue = Math.max(tuitionAmount - newTotalPaid, 0);

    transaction.update(studentRef, { totalPaid: newTotalPaid, balanceDue: newBalanceDue });

    transaction.set(entryRef, {
      type: 'recette',
      category: 'pension',
      amount,
      description: `Paiement pension - ${student.nom} ${student.prenom} (${installmentLabel || ''})`,
      date: FieldValue.serverTimestamp(),
      relatedPaymentId: paymentRef.id,
    });

    return { receiptNumber, student, school, newTotalPaid, newBalanceDue };
  });

  const pdfBuffer = await buildReceiptPdf({
    school: result.school,
    title: 'Reçu de paiement',
    lines: [
      { label: 'N° de reçu', value: result.receiptNumber },
      { label: 'Nom et prénom', value: `${result.student.nom} ${result.student.prenom}` },
      { label: 'Matricule', value: result.student.matricule },
      { label: 'Tranche', value: installmentLabel || '-' },
      { label: 'Montant payé', value: `${amount} FCFA` },
      { label: 'Mode de paiement', value: paymentMethod },
      { label: 'Solde restant', value: `${result.newBalanceDue} FCFA` },
    ],
  });

  return {
    paymentId: paymentRef.id,
    receiptNumber: result.receiptNumber,
    totalPaid: result.newTotalPaid,
    balanceDue: result.newBalanceDue,
    receipt: {
      fileName: `recu-paiement-${result.receiptNumber}.pdf`,
      pdfBase64: pdfBuffer.toString('base64'),
    },
  };
});

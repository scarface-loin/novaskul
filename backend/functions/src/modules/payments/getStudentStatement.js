const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { tsToIso } = require('../../lib/timestamps');

// admin_ecole - Relevé de compte élève : historique des paiements et solde restant dû (section 6)
exports.getStudentStatement = onCall({ region: REGION }, async (request) => {
  const { schoolId, studentId } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  const studentSnap = await db.doc(`schools/${schoolId}/students/${studentId}`).get();
  if (!studentSnap.exists) notFound('Élève introuvable.');
  const student = studentSnap.data();

  const classSnap = await db.doc(`schools/${schoolId}/classes/${student.classId}`).get();
  const tuitionAmount = classSnap.exists ? classSnap.data().tuitionAmount || 0 : 0;

  const paymentsSnap = await db.collection(`schools/${schoolId}/students/${studentId}/payments`)
    .orderBy('paidAt', 'desc').get();

  return {
    student: { studentId, matricule: student.matricule, nom: student.nom, prenom: student.prenom },
    tuitionAmount,
    totalPaid: student.totalPaid || 0,
    balanceDue: student.balanceDue || 0,
    payments: paymentsSnap.docs.map((d) => {
      const payment = d.data();
      return { paymentId: d.id, ...payment, paidAt: tsToIso(payment.paidAt) };
    }),
  };
});

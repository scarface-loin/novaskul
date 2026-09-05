const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Configuration du personnel rémunéré (section 7)
exports.setStaffSalary = onCall({ region: REGION }, async (request) => {
  const { schoolId, staffId, nom, prenom, fonction, linkedTeacherId, salaryAmount, paymentSchedule } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!nom || !prenom || !fonction || !salaryAmount || salaryAmount <= 0) {
    invalidArgument('nom, prenom, fonction et salaryAmount (positif) requis.');
  }

  const staffCol = db.collection(`schools/${schoolId}/staff`);
  const payload = {
    nom,
    prenom,
    fonction,
    linkedTeacherId: linkedTeacherId || null,
    salaryAmount,
    paymentSchedule: paymentSchedule || 'mensuel',
  };

  if (staffId) {
    const ref = staffCol.doc(staffId);
    if (!(await ref.get()).exists) notFound('Membre du personnel introuvable.');
    await ref.update(payload);
    return { staffId };
  }

  const ref = await staffCol.add(payload);
  return { staffId: ref.id };
});

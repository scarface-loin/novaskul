const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Suivi des impayés (section 6) : rapport simple listant les élèves dont le
// solde est supérieur à zéro après une échéance de tranche dépassée. L'envoi automatique de
// relances SMS/email n'est pas inclus (hors périmètre - section 15).
exports.listOverdueStudents = onCall({ region: REGION }, async (request) => {
  const { schoolId } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  const now = new Date();
  const classesSnap = await db.collection(`schools/${schoolId}/classes`).get();

  const overdue = [];
  for (const classDoc of classesSnap.docs) {
    const classData = classDoc.data();
    const installments = classData.tuitionInstallments || [];
    const overdueInstallment = installments
      .filter((i) => i.dueDate && new Date(i.dueDate) < now)
      .sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate))[0];

    if (!overdueInstallment) continue;

    const studentsSnap = await db.collection(`schools/${schoolId}/students`)
      .where('classId', '==', classDoc.id)
      .where('status', '==', 'inscrit')
      .get();

    studentsSnap.docs.forEach((studentDoc) => {
      const student = studentDoc.data();
      if ((student.balanceDue || 0) > 0) {
        overdue.push({
          studentId: studentDoc.id,
          matricule: student.matricule,
          nom: student.nom,
          prenom: student.prenom,
          classId: classDoc.id,
          className: classData.name,
          balanceDue: student.balanceDue,
          lastOverdueInstallment: overdueInstallment.label,
          dueDate: overdueInstallment.dueDate,
        });
      }
    });
  }

  return { overdue, count: overdue.length };
});

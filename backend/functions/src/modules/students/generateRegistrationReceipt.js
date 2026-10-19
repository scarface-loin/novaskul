const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, notFound, failedPrecondition } = require('../../lib/errors');
const { buildReceiptPdf } = require('../../lib/pdf/receipt');

// admin_ecole - Reçu d'inscription en PDF à la volée, non stocké (section 5.4, 15) : régénérable
// à tout moment à partir des données Firestore de l'élève.
exports.generateRegistrationReceipt = onCall({ region: REGION }, async (request) => {
  const { schoolId, studentId } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);

  const [schoolSnap, studentSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/students/${studentId}`).get(),
  ]);
  if (!schoolSnap.exists) notFound('Établissement introuvable.');
  if (!studentSnap.exists) notFound('Élève introuvable.');

  const school = schoolSnap.data();
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
  const student = studentSnap.data();
  const classSnap = await db.doc(`schools/${schoolId}/classes/${student.classId}`).get();
  const className = classSnap.exists ? classSnap.data().name : '';

  const pdfBuffer = await buildReceiptPdf({
    school,
    title: "Reçu d'inscription",
    lines: [
      { label: 'Matricule', value: student.matricule },
      { label: 'Nom et prénom', value: `${student.nom} ${student.prenom}` },
      { label: 'Date de naissance', value: student.dateNaissance },
      { label: 'Classe', value: className },
      { label: 'Année scolaire', value: school.academicYear },
    ],
    footerNote: 'Ce reçu atteste uniquement de l\'enregistrement administratif de l\'élève.',
  });

  return {
    fileName: `recu-inscription-${student.matricule}.pdf`,
    pdfBase64: pdfBuffer.toString('base64'),
  };
});

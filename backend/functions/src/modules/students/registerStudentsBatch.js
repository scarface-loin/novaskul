const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { afterStudentWrite } = require('../../lib/inlineTriggers');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, failedPrecondition, notFound } = require('../../lib/errors');
const { nextMatricules } = require('../../lib/matricule');
const { validateBatchStudents, checkBatchQuota } = require('../../lib/studentBatch');

// admin_ecole - Inscription d'une liste d'élèves relue après extractStudentList
// (spec 2026-12-09-import-liste-eleves-design.md, §5.3).
//
// Tout le lot est inscrit dans UNE transaction : contrôle du quota, réservation des matricules
// et création des élèves réussissent ou échouent ensemble. Jamais une demi-classe inscrite.
// 200 élèves au plus : ~203 écritures, sous la limite de 500 d'une transaction Firestore.
exports.registerStudentsBatch = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, students } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!classId) invalidArgument('classId requis.');
  const rows = validateBatchStudents(students);

  const schoolRef = db.doc(`schools/${schoolId}`);
  const classRef = db.doc(`schools/${schoolId}/classes/${classId}`);
  const studentsCol = db.collection(`schools/${schoolId}/students`);

  const matricules = await db.runTransaction(async (transaction) => {
    const [schoolSnap, classSnap] = await Promise.all([transaction.get(schoolRef), transaction.get(classRef)]);
    if (!schoolSnap.exists) notFound('Établissement introuvable.');
    if (!classSnap.exists) notFound('Classe introuvable.');
    const school = schoolSnap.data();
    if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
    checkBatchQuota(school, rows.length);

    const reserved = await nextMatricules(
      transaction, db, schoolId, school.code, school.academicYear, rows.length
    );
    const tuition = classSnap.data().tuitionAmount || 0;

    rows.forEach((row, index) => {
      transaction.set(studentsCol.doc(), {
        matricule: reserved[index],
        nom: row.nom,
        prenom: row.prenom,
        dateNaissance: row.dateNaissance,
        lieuNaissance: null,
        sexe: row.sexe,
        classId,
        isRepeater: row.isRepeater,
        parent: {},
        registrationMethod: 'import_liste',
        status: 'inscrit',
        totalPaid: 0,
        balanceDue: tuition,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: request.auth.uid,
      });
    });

    transaction.update(schoolRef, { currentStudentCount: FieldValue.increment(rows.length) });
    return reserved;
  });

  // Serveur autonome uniquement (effectif de la classe) ; sur Firebase, c'est onStudentWritten.
  await afterStudentWrite(schoolId, null, { classId, status: 'inscrit' });

  return { count: matricules.length, matricules };
});

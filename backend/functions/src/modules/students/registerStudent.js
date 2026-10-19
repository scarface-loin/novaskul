const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { afterStudentWrite } = require('../../lib/inlineTriggers');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, failedPrecondition, notFound } = require('../../lib/errors');
const { nextMatricule } = require('../../lib/matricule');

// admin_ecole - Création d'un élève, avec contrôle de quota (section 5.2, 5.3).
//
// Le contrôle de quota (currentStudentCount < maxStudents), l'incrément atomique du
// compteur de matricule et l'incrément de currentStudentCount sont effectués DANS LA MÊME
// transaction Firestore que la création du document élève. C'est volontaire : contrairement
// à la désinscription (gérée par un trigger, cf. triggers/onStudentWritten.js), le contrôle
// de quota doit être strictement atomique pour éviter qu'un pic d'inscriptions simultanées
// ne dépasse le quota (risque explicitement signalé section 5.2/5.3).
//
// `pendingStudentId` (optionnel) : les règles Storage exigent le studentId dans le chemin des
// pièces jointes (`schools/{schoolId}/students/{studentId}/documents/...`), qui doit donc être
// connu par le client AVANT l'upload - donc avant que cette fonction ne crée le document élève.
// Le client génère cet ID côté SDK Firestore (`doc().id`, aucune écriture) pour le parcours
// "capture_document" et l'utilise à la fois comme dossier d'upload et comme argument ici ; il
// est alors utilisé comme ID définitif du document élève au lieu d'un ID auto-généré.
exports.registerStudent = onCall({ region: REGION }, async (request) => {
  const {
    schoolId, classId, nom, prenom, dateNaissance, lieuNaissance, sexe,
    isRepeater, parent, registrationMethod, documents, pendingStudentId,
  } = request.data || {};

  requirePedagogicalStaff(request.auth, schoolId);

  if (!classId || !nom || !prenom) invalidArgument('classId, nom et prenom sont requis.');
  if (!['capture_document', 'saisie_manuelle'].includes(registrationMethod)) {
    invalidArgument("registrationMethod doit être 'capture_document' ou 'saisie_manuelle'.");
  }

  const schoolRef = db.doc(`schools/${schoolId}`);
  const classRef = db.doc(`schools/${schoolId}/classes/${classId}`);
  const studentsCol = db.collection(`schools/${schoolId}/students`);
  const studentRef = pendingStudentId ? studentsCol.doc(pendingStudentId) : studentsCol.doc();

  const result = await db.runTransaction(async (transaction) => {
    const [schoolSnap, classSnap, existingStudentSnap] = await Promise.all([
      transaction.get(schoolRef),
      transaction.get(classRef),
      transaction.get(studentRef),
    ]);

    if (!schoolSnap.exists) notFound('Établissement introuvable.');
    if (!classSnap.exists) notFound('Classe introuvable.');
    if (existingStudentSnap.exists) failedPrecondition('pendingStudentId déjà utilisé par un autre élève.');

    const school = schoolSnap.data();
    if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');

    const currentCount = school.currentStudentCount || 0;
    if (currentCount >= school.maxStudents) {
      failedPrecondition(`Quota d'élèves atteint (${school.maxStudents}). Contactez le superadministrateur pour l'augmenter.`);
    }

    const matricule = await nextMatricule(transaction, db, schoolId, school.code, school.academicYear);

    transaction.set(studentRef, {
      matricule,
      nom,
      prenom,
      dateNaissance: dateNaissance || null,
      lieuNaissance: lieuNaissance || null,
      sexe: sexe || null,
      classId,
      isRepeater: !!isRepeater,
      parent: parent || {},
      registrationMethod,
      status: 'inscrit',
      totalPaid: 0,
      balanceDue: classSnap.data().tuitionAmount || 0,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: request.auth.uid,
    });

    (documents || []).forEach((docInput) => {
      const docRef = studentRef.collection('documents').doc();
      transaction.set(docRef, {
        type: docInput.type || 'autre',
        storagePath: docInput.storagePath,
        ocrExtractedData: docInput.ocrExtractedData || null,
        verifiedByAdmin: !!docInput.verifiedByAdmin,
      });
    });

    transaction.update(schoolRef, {
      currentStudentCount: FieldValue.increment(1),
    });

    return { matricule };
  });

  // Serveur autonome uniquement (effectif de la classe) ; sur Firebase, c'est onStudentWritten.
  await afterStudentWrite(schoolId, null, { classId, status: 'inscrit' });

  return { studentId: studentRef.id, matricule: result.matricule };
});

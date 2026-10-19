const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { db, FieldValue } = require('../config/admin');
const { REGION } = require('../config/constants');

// Maintient `class.effectif` à jour (section 3.2) et décrémente `school.currentStudentCount`
// lors d'une désinscription (section 3.1). L'incrément à l'inscription, lui, est fait de
// façon atomique et SYNCHRONE dans registerStudent.js (transaction), afin de garantir le
// contrôle de quota même en cas d'inscriptions simultanées - un trigger asynchrone serait
// trop tardif pour cette vérification (voir commentaire dans registerStudent.js).
//
// La logique est une fonction ordinaire : le serveur autonome (server.js, sans Cloud
// Functions) l'exécute lui-même juste après l'écriture (voir lib/inlineTriggers.js).
async function handleStudentWrite(schoolId, before, after) {
  const classIds = new Set();
  if (before?.classId) classIds.add(before.classId);
  if (after?.classId) classIds.add(after.classId);

  await Promise.all(Array.from(classIds).map(async (classId) => {
    const countSnap = await db.collection(`schools/${schoolId}/students`)
      .where('classId', '==', classId)
      .where('status', '==', 'inscrit')
      .count()
      .get();
    await db.doc(`schools/${schoolId}/classes/${classId}`)
      .update({ effectif: countSnap.data().count })
      .catch(() => {});
  }));

  const becameDesinscrit = before?.status === 'inscrit' && after?.status === 'desinscrit';
  const deletedWhileInscrit = before?.status === 'inscrit' && after === null;

  if (becameDesinscrit || deletedWhileInscrit) {
    await db.doc(`schools/${schoolId}`).update({
      currentStudentCount: FieldValue.increment(-1),
    });
  }
}

exports.onStudentWritten = onDocumentWritten(
  { document: 'schools/{schoolId}/students/{studentId}', region: REGION },
  (event) =>
    handleStudentWrite(
      event.params.schoolId,
      event.data.before.exists ? event.data.before.data() : null,
      event.data.after.exists ? event.data.after.data() : null
    )
);

exports.handleStudentWrite = handleStudentWrite;

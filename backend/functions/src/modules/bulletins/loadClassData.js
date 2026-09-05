const { db } = require('../../config/admin');
const { notFound, failedPrecondition } = require('../../lib/errors');

// Charge tout ce qu'il faut pour calculer/générer les bulletins d'une classe pour une
// période donnée : école, classe, matières (avec coefficient/catégorie), élèves inscrits,
// et toutes les notes validées de cette classe/période, indexées par studentId::subjectId.
async function loadClassData(schoolId, classId, periodId) {
  const [schoolSnap, classSnap, subjectsSnap, periodSnap, studentsSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/classes/${classId}`).get(),
    db.collection(`schools/${schoolId}/classes/${classId}/subjects`).orderBy('order', 'asc').get(),
    db.doc(`schools/${schoolId}/academicPeriods/${periodId}`).get(),
    db.collection(`schools/${schoolId}/students`).where('classId', '==', classId).where('status', '==', 'inscrit').get(),
  ]);

  if (!schoolSnap.exists) notFound('Établissement introuvable.');
  if (!classSnap.exists) notFound('Classe introuvable.');
  if (!periodSnap.exists) notFound('Période introuvable.');

  const school = { id: schoolSnap.id, ...schoolSnap.data() };
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
  const classDoc = { id: classSnap.id, ...classSnap.data() };
  const period = { id: periodSnap.id, ...periodSnap.data() };
  const subjects = subjectsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const students = studentsSnap.docs.map((d) => ({ studentId: d.id, fullName: `${d.data().nom} ${d.data().prenom}`, ...d.data() }));

  const gradesSnap = await db.collection(`schools/${schoolId}/grades`)
    .where('classId', '==', classId)
    .where('periodId', '==', periodId)
    .get();

  const gradesMap = new Map();
  gradesSnap.docs.forEach((doc) => {
    const g = doc.data();
    if (g.status !== 'validee') return;
    const key = `${g.studentId}::${g.subjectId}`;
    if (!gradesMap.has(key)) gradesMap.set(key, {});
    gradesMap.get(key)[g.sequenceKey] = g.value;
  });

  return { school, classDoc, period, subjects, students, gradesMap };
}

module.exports = { loadClassData };

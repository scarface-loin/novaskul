const { db } = require('../../config/admin');
const { notFound, failedPrecondition } = require('../../lib/errors');
const { addGradeToMap } = require('../../lib/gradeCalculations');

// Charge tout ce qu'il faut pour calculer les bulletins d'une classe : école, classe, matières
// (avec coefficient/catégorie), élèves inscrits, toutes les périodes de l'école (dans l'ordre),
// et les notes validées de cette classe pour les périodes demandées (plusieurs pour le bilan
// annuel), indexées par studentId::subjectId puis par sequenceKey.
async function loadClassData(schoolId, classId, periodIds) {
  const ids = Array.isArray(periodIds) ? periodIds : [periodIds];
  const [schoolSnap, classSnap, subjectsSnap, periodsSnap, studentsSnap] = await Promise.all([
    db.doc(`schools/${schoolId}`).get(),
    db.doc(`schools/${schoolId}/classes/${classId}`).get(),
    db.collection(`schools/${schoolId}/classes/${classId}/subjects`).orderBy('order', 'asc').get(),
    db.collection(`schools/${schoolId}/academicPeriods`).orderBy('order', 'asc').get(),
    db.collection(`schools/${schoolId}/students`).where('classId', '==', classId).where('status', '==', 'inscrit').get(),
  ]);

  if (!schoolSnap.exists) notFound('Établissement introuvable.');
  if (!classSnap.exists) notFound('Classe introuvable.');
  const periods = periodsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (ids.some((id) => !periods.some((p) => p.id === id))) notFound('Période introuvable.');

  const school = { id: schoolSnap.id, ...schoolSnap.data() };
  if (school.status !== 'active') failedPrecondition('Cet établissement est suspendu.');
  const classDoc = { id: classSnap.id, ...classSnap.data() };
  const subjects = subjectsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const students = studentsSnap.docs.map((d) => ({ studentId: d.id, fullName: `${d.data().nom} ${d.data().prenom}`, ...d.data() }));

  const gradesSnaps = await Promise.all(ids.map((periodId) => db.collection(`schools/${schoolId}/grades`)
    .where('classId', '==', classId)
    .where('periodId', '==', periodId)
    .get()));

  const gradesMap = new Map();
  gradesSnaps.flatMap((snap) => snap.docs).forEach((doc) => addGradeToMap(gradesMap, doc.data()));

  // Nom de l'enseignant de chaque matière, pour le bulletin.
  const teacherUids = [...new Set(subjects.map((s) => s.teacherUid).filter(Boolean))];
  const teacherSnaps = await Promise.all(teacherUids.map((uid) => db.doc(`schools/${schoolId}/teachers/${uid}`).get()));
  const teacherNames = new Map(teacherSnaps.filter((t) => t.exists)
    .map((t) => [t.id, [t.data().prenom, t.data().nom].filter(Boolean).join(' ')]));
  subjects.forEach((s) => { s.teacherName = teacherNames.get(s.teacherUid) || null; });

  return { school, classDoc, periods, subjects, students, gradesMap };
}

module.exports = { loadClassData };

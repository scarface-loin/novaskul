const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - CRUD classes et matières/coefficients (section 8, function `configureClassSubjects`)
// Dispatché par `action` pour couvrir l'ensemble des opérations listées dans le récapitulatif
// des Cloud Functions (section 12) sans multiplier les endpoints.
exports.configureClassSubjects = onCall({ region: REGION }, async (request) => {
  const { schoolId, action, classId, subjectId, data } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!schoolId || !action) invalidArgument('schoolId et action requis.');
  await loadActiveSchoolOrThrow(schoolId);

  const classesCol = db.collection(`schools/${schoolId}/classes`);

  switch (action) {
    case 'listClasses': {
      const snap = await classesCol.get();
      const classes = await Promise.all(snap.docs.map(async (doc) => {
        const subjectsSnap = await doc.ref.collection('subjects').orderBy('order', 'asc').get();
        return { classId: doc.id, ...doc.data(), subjects: subjectsSnap.docs.map((s) => ({ subjectId: s.id, ...s.data() })) };
      }));
      return { classes };
    }

    case 'createClass': {
      if (!data?.name) invalidArgument('name requis pour créer une classe.');
      const ref = await classesCol.add({
        name: data.name,
        level: data.level || '',
        effectif: 0,
        classTeacherUid: data.classTeacherUid || null,
        tuitionAmount: data.tuitionAmount || 0,
        tuitionInstallments: data.tuitionInstallments || [],
      });
      return { classId: ref.id };
    }

    case 'updateClass': {
      if (!classId) invalidArgument('classId requis.');
      const ref = classesCol.doc(classId);
      if (!(await ref.get()).exists) notFound('Classe introuvable.');
      await ref.update(data || {});
      return { classId };
    }

    case 'deleteClass': {
      if (!classId) invalidArgument('classId requis.');
      const ref = classesCol.doc(classId);
      const snap = await ref.get();
      if (!snap.exists) notFound('Classe introuvable.');
      const studentsSnap = await db.collection(`schools/${schoolId}/students`)
        .where('classId', '==', classId).where('status', '==', 'inscrit').limit(1).get();
      if (!studentsSnap.empty) {
        invalidArgument('Impossible de supprimer une classe contenant des élèves inscrits.');
      }
      await ref.delete();
      return { classId, deleted: true };
    }

    case 'createSubject': {
      if (!classId || !data?.name) invalidArgument('classId et name requis pour créer une matière.');
      const classRef = classesCol.doc(classId);
      if (!(await classRef.get()).exists) notFound('Classe introuvable.');
      const ref = await classRef.collection('subjects').add({
        name: data.name,
        coefficient: data.coefficient || 1,
        category: data.category || 'autres',
        teacherUid: data.teacherUid || null,
        order: data.order ?? 0,
      });
      return { classId, subjectId: ref.id };
    }

    case 'updateSubject': {
      if (!classId || !subjectId) invalidArgument('classId et subjectId requis.');
      const ref = classesCol.doc(classId).collection('subjects').doc(subjectId);
      if (!(await ref.get()).exists) notFound('Matière introuvable.');
      await ref.update(data || {});
      return { classId, subjectId };
    }

    case 'deleteSubject': {
      if (!classId || !subjectId) invalidArgument('classId et subjectId requis.');
      await classesCol.doc(classId).collection('subjects').doc(subjectId).delete();
      return { classId, subjectId, deleted: true };
    }

    default:
      invalidArgument(`Action inconnue : ${action}`);
  }
});

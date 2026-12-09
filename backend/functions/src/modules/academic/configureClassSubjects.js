const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, requireAdminEcole, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { validateClassesBatch, validateSubjects, subjectsToAdd } = require('../../lib/classBatch');
const { validateSchoolProfile } = require('../../lib/schoolProfile');

// Ajoute au lot l'écriture d'une classe et de ses matières (ordre = ordre de la liste).
function queueClass(batch, classesCol, c) {
  const ref = classesCol.doc();
  batch.set(ref, {
    name: c.name,
    level: c.level,
    levelId: c.levelId,
    section: c.section,
    effectif: 0,
    classTeacherUid: c.classTeacherUid || null,
    tuitionAmount: c.tuitionAmount,
    tuitionInstallments: [],
  });
  c.subjects.forEach((s, i) => {
    batch.set(ref.collection('subjects').doc(), { ...s, teacherUid: null, order: i });
  });
  return ref.id;
}

async function existingClassNames(classesCol) {
  const snap = await classesCol.select('name').get();
  return snap.docs.map((d) => d.get('name')).filter(Boolean);
}

// admin_ecole - CRUD classes et matières/coefficients (section 8, function `configureClassSubjects`)
// Dispatché par `action` pour couvrir l'ensemble des opérations listées dans le récapitulatif
// des Cloud Functions (section 12) sans multiplier les endpoints.
exports.configureClassSubjects = onCall({ region: REGION }, async (request) => {
  const { schoolId, action, classId, subjectId, data } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!schoolId || !action) invalidArgument('schoolId et action requis.');
  const school = await loadActiveSchoolOrThrow(schoolId);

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
      // Une classe, éventuellement avec sa liste de matières : même validation que le lot.
      const check = validateClassesBatch([{ ...data, subjects: data.subjects ?? [] }], await existingClassNames(classesCol));
      if (!check.ok) invalidArgument(check.error);
      const c = { ...check.value[0], classTeacherUid: data.classTeacherUid || null };
      const batch = db.batch();
      const newId = queueClass(batch, classesCol, c);
      await batch.commit();
      return { classId: newId };
    }

    case 'createClassesBatch': {
      // Création en lot (rentrée) : tout ou rien, en un seul lot Firestore.
      const check = validateClassesBatch(data?.classes, await existingClassNames(classesCol));
      if (!check.ok) invalidArgument(check.error);
      const batch = db.batch();
      const classIds = check.value.map((c) => queueClass(batch, classesCol, c));
      await batch.commit();
      return { classIds };
    }

    case 'addSubjectsBatch': {
      if (!classId) invalidArgument('classId requis.');
      const classRef = classesCol.doc(classId);
      if (!(await classRef.get()).exists) notFound('Classe introuvable.');
      const check = validateSubjects(data?.subjects);
      if (!check.ok) invalidArgument(check.error);
      const existing = await classRef.collection('subjects').get();
      const toAdd = subjectsToAdd(existing.docs.map((d) => d.get('name')), check.value);
      const maxOrder = existing.docs.reduce((m, d) => Math.max(m, Number(d.get('order')) || 0), -1);
      if (existing.size + toAdd.length > 30) invalidArgument('Au plus 30 matières par classe.');
      const batch = db.batch();
      toAdd.forEach((s, i) => {
        batch.set(classRef.collection('subjects').doc(), { ...s, teacherUid: null, order: maxOrder + 1 + i });
      });
      await batch.commit();
      return { classId, added: toAdd.length };
    }

    case 'setSchoolProfile': {
      // Le profil (sections, enseignements) engage toute l'école : réservé au proviseur.
      requireAdminEcole(request.auth, schoolId);
      const check = validateSchoolProfile(school.data.type, data);
      if (!check.ok) invalidArgument('Choisissez au moins une section et, au secondaire, un enseignement.');
      await school.ref.update({ sections: check.value.sections ?? [], enseignements: check.value.enseignements ?? [] });
      return { ok: true };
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

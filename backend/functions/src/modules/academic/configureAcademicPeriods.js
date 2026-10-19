const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Définit la structure des périodes académiques (section 8, 10.2)
exports.configureAcademicPeriods = onCall({ region: REGION }, async (request) => {
  const { schoolId, action, periodId, data, bulletinTemplateConfig } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!schoolId || !action) invalidArgument('schoolId et action requis.');
  await loadActiveSchoolOrThrow(schoolId);

  const periodsCol = db.collection(`schools/${schoolId}/academicPeriods`);

  switch (action) {
    case 'list': {
      const snap = await periodsCol.orderBy('order', 'asc').get();
      return { periods: snap.docs.map((d) => ({ periodId: d.id, ...d.data() })) };
    }

    case 'create': {
      if (!data?.label || !data?.type) invalidArgument('label et type requis (trimestre|semestre).');
      const ref = await periodsCol.add({
        label: data.label,
        type: data.type,
        order: data.order ?? 0,
        startDate: data.startDate || null,
        endDate: data.endDate || null,
      });
      return { periodId: ref.id };
    }

    case 'update': {
      if (!periodId) invalidArgument('periodId requis.');
      const ref = periodsCol.doc(periodId);
      if (!(await ref.get()).exists) notFound('Période introuvable.');
      await ref.update(data || {});
      return { periodId };
    }

    case 'delete': {
      if (!periodId) invalidArgument('periodId requis.');
      await periodsCol.doc(periodId).delete();
      return { periodId, deleted: true };
    }

    // Met à jour la configuration du template de bulletin de l'établissement (section 10.2) -
    // modifiable sans redéploiement de code, comme demandé.
    case 'updateBulletinTemplateConfig': {
      if (!bulletinTemplateConfig) invalidArgument('bulletinTemplateConfig requis.');
      await db.doc(`schools/${schoolId}`).update({ bulletinTemplateConfig });
      return { schoolId, updated: true };
    }

    default:
      invalidArgument(`Action inconnue : ${action}`);
  }
});

const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { defaultPeriods, missingSequenceUpdates, validateSequences } = require('../../lib/academicPeriods');

function checkedSequences(sequences) {
  if (sequences === undefined) return undefined;
  const result = validateSequences(sequences);
  if (!result.ok) invalidArgument(result.message);
  return result.value;
}

// admin_ecole - Définit la structure des périodes académiques (section 8, 10.2)
exports.configureAcademicPeriods = onCall({ region: REGION }, async (request) => {
  const { schoolId, action, periodId, data, bulletinTemplateConfig } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  if (!schoolId || !action) invalidArgument('schoolId et action requis.');
  const { data: school } = await loadActiveSchoolOrThrow(schoolId);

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
        ...(data.sequences !== undefined ? { sequences: checkedSequences(data.sequences) } : {}),
      });
      return { periodId: ref.id };
    }

    case 'update': {
      if (!periodId) invalidArgument('periodId requis.');
      const ref = periodsCol.doc(periodId);
      if (!(await ref.get()).exists) notFound('Période introuvable.');
      const update = { ...(data || {}) };
      if (update.sequences !== undefined) update.sequences = checkedSequences(update.sequences);
      await ref.update(update);
      return { periodId };
    }

    case 'delete': {
      if (!periodId) invalidArgument('periodId requis.');
      await periodsCol.doc(periodId).delete();
      return { periodId, deleted: true };
    }

    // Trimestres et séquences par défaut, pour une école qui n'a encore aucune période.
    case 'createDefaults': {
      if (!(await periodsCol.limit(1).get()).empty) invalidArgument("L'établissement a déjà des périodes.");
      const periods = defaultPeriods(school.type, school.academicYear);
      if (periods.length === 0) invalidArgument("Pas de périodes par défaut pour l'enseignement supérieur.");
      const batch = db.batch();
      periods.forEach(({ id, ...rest }) => batch.set(periodsCol.doc(id), rest));
      await batch.commit();
      return { created: periods.length };
    }

    // Ajoute les séquences par défaut aux périodes 1 à 3 qui n'en ont pas encore.
    case 'completeSequences': {
      const snap = await periodsCol.get();
      const updates = missingSequenceUpdates(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      const batch = db.batch();
      updates.forEach((u) => batch.update(periodsCol.doc(u.id), { sequences: u.sequences }));
      if (updates.length > 0) await batch.commit();
      return { updated: updates.length };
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

const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Rapport financier simple : total recettes / dépenses / solde sur une période (section 7)
exports.generateFinancialReport = onCall({ region: REGION }, async (request) => {
  const { schoolId, startDate, endDate } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!startDate || !endDate) invalidArgument('startDate et endDate requis.');

  const start = new Date(startDate);
  const end = new Date(endDate);

  const snap = await db.collection(`schools/${schoolId}/accountingEntries`)
    .where('date', '>=', start)
    .where('date', '<=', end)
    .get();

  let totalRecettes = 0;
  let totalDepenses = 0;
  const byCategory = {};

  snap.docs.forEach((doc) => {
    const entry = doc.data();
    const bucket = byCategory[entry.category] || { recettes: 0, depenses: 0 };
    if (entry.type === 'recette') {
      totalRecettes += entry.amount;
      bucket.recettes += entry.amount;
    } else {
      totalDepenses += entry.amount;
      bucket.depenses += entry.amount;
    }
    byCategory[entry.category] = bucket;
  });

  return {
    period: { startDate, endDate },
    totalRecettes,
    totalDepenses,
    solde: totalRecettes - totalDepenses,
    byCategory,
    entryCount: snap.size,
  };
});

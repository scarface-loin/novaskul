const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAdminEcole, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// admin_ecole - Écriture manuelle du journal comptable (recette ou dépense hors pension/salaire) - section 7
exports.addAccountingEntry = onCall({ region: REGION }, async (request) => {
  const { schoolId, type, category, amount, description, date } = request.data || {};
  requireAdminEcole(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!['recette', 'depense'].includes(type)) invalidArgument("type doit être 'recette' ou 'depense'.");
  if (!category || !amount || amount <= 0) invalidArgument('category et amount (positif) requis.');

  const ref = await db.collection(`schools/${schoolId}/accountingEntries`).add({
    type,
    category,
    amount,
    description: description || '',
    date: date ? new Date(date) : FieldValue.serverTimestamp(),
    relatedPaymentId: null,
  });

  return { entryId: ref.id };
});

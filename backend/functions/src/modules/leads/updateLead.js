const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue, Timestamp } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin, invalidArgument, notFound } = require('../../lib/errors');
const { parseUpdateLeadInput } = require('../../lib/leadValidation');

// superadmin - Met à jour une demande de démo de /leads/{leadId} : statut, note interne ou
// établissement créé à partir du prospect (spec §7.4). Les données sont validées par
// parseUpdateLeadInput ; seul le super-admin peut appeler ce callable.
exports.updateLead = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);

  const parsed = parseUpdateLeadInput(request.data);
  if (!parsed.ok) invalidArgument(parsed.message);
  const { leadId, status, note, convertedSchoolId } = parsed.value;

  const ref = db.collection('leads').doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) notFound('Demande introuvable.');

  const changes = { updatedAt: FieldValue.serverTimestamp() };
  if (status !== undefined) changes.status = status;
  // Un prospect converti devient client : sa demande n'expire plus (la suppression automatique
  // à 12 mois ne vise que les demandes sans suite).
  if (status === 'converti') changes.expiresAt = FieldValue.delete();
  if (convertedSchoolId !== undefined) changes.convertedSchoolId = convertedSchoolId;
  // serverTimestamp() est interdit dans arrayUnion : l'horodatage de la note est Timestamp.now().
  if (note !== undefined) {
    changes.notes = FieldValue.arrayUnion({ text: note, at: Timestamp.now(), by: request.auth.uid });
  }

  await ref.update(changes);
  return { ok: true };
});

const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument } = require('../../lib/errors');
const { tsToIso } = require('../../lib/timestamps');

// admin_ecole - toutes les demandes de l'établissement (file d'attente à traiter).
// enseignant - uniquement ses propres demandes soumises (suivi de statut), jamais celles des
// autres enseignants - filtré côté serveur, jamais fait confiance à un studentId/uid envoyé
// par le client pour cette restriction.
exports.listGradeCorrectionRequests = onCall({ region: REGION }, async (request) => {
  const { schoolId, status } = request.data || {};
  requireRole(request.auth, [ROLES.ENSEIGNANT, ROLES.ADMIN_ECOLE, ROLES.CENSEUR]);
  requireSchoolMatch(request.auth, schoolId);
  if (status && !['en_attente', 'approuvee', 'rejetee'].includes(status)) {
    invalidArgument("status doit être 'en_attente', 'approuvee' ou 'rejetee'.");
  }

  let query = db.collection(`schools/${schoolId}/gradeCorrectionRequests`);
  if (request.auth.token.role === ROLES.ENSEIGNANT) {
    query = query.where('requestedBy', '==', request.auth.uid);
  }
  if (status) {
    query = query.where('status', '==', status);
  }

  const snap = await query.orderBy('createdAt', 'desc').get();
  const requests = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      requestId: doc.id,
      ...data,
      createdAt: tsToIso(data.createdAt),
      reviewedAt: tsToIso(data.reviewedAt),
    };
  });

  return { requests };
});

const { onCall } = require('firebase-functions/v2/https');
const { db, storage } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin, invalidArgument, notFound } = require('../../lib/errors');

// superadmin - Associe le logo déjà déposé dans Storage (schools/{schoolId}/logo/...,
// autorisé par storage.rules) à l'établissement. `logoStoragePath` est la source de vérité
// utilisée par le rendu des bulletins/reçus (téléchargement via Admin SDK, plus fiable qu'une
// URL publique) ; `logoUrl` (URL signée longue durée) n'est fournie que pour un éventuel
// affichage de prévisualisation côté frontend.
exports.setSchoolLogo = onCall({ region: REGION }, async (request) => {
  const { schoolId, storagePath } = request.data || {};
  requireSuperadmin(request.auth);
  if (!storagePath || !storagePath.startsWith(`schools/${schoolId}/logo/`)) {
    invalidArgument("storagePath doit être sous 'schools/{schoolId}/logo/'.");
  }

  const schoolRef = db.doc(`schools/${schoolId}`);
  if (!(await schoolRef.get()).exists) notFound('Établissement introuvable.');

  const file = storage.bucket().file(storagePath);
  const [exists] = await file.exists();
  if (!exists) notFound("Fichier introuvable dans Storage à ce chemin.");

  const [logoUrl] = await file.getSignedUrl({ action: 'read', expires: '01-01-2491' });

  await schoolRef.update({ logoStoragePath: storagePath, logoUrl });

  return { schoolId, logoStoragePath: storagePath, logoUrl };
});

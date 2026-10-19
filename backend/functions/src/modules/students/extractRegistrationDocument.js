const { onCall } = require('firebase-functions/v2/https');
const { storage } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { extractRegistrationDocument: runExtraction, GEMINI_API_KEY } = require('../../services/visionAI');

// admin_ecole - Proxy IA : extraction des données d'un acte de naissance déjà déposé dans
// Storage par le client (section 5.1, 11). Le résultat est retourné pour vérification/
// correction manuelle par l'agent d'inscription - il n'est persisté que lors de
// `registerStudent`, une fois confirmé.
exports.extractRegistrationDocument = onCall({ region: REGION, secrets: [GEMINI_API_KEY], timeoutSeconds: 120 }, async (request) => {
  const { schoolId, storagePath, mimeType } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);
  if (!storagePath) invalidArgument('storagePath requis.');
  if (!storagePath.startsWith(`schools/${schoolId}/students/`)) {
    invalidArgument('storagePath en dehors du dossier de cet établissement.');
  }

  const [buffer] = await storage.bucket().file(storagePath).download();
  const extracted = await runExtraction(buffer, mimeType || 'image/jpeg');

  return { extracted, storagePath };
});

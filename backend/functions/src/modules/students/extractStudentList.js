const { onCall } = require('firebase-functions/v2/https');
const { storage } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requirePedagogicalStaff, invalidArgument } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { fileToGeminiInput, normalizeStudentRows } = require('../../lib/studentImport');
const { extractStudentList: runExtraction, GEMINI_API_KEY } = require('../../services/visionAI');

// admin_ecole - Lecture d'une liste d'élèves (photo, PDF, Word, Excel) déjà déposée dans
// Storage, pour inscrire une classe d'un coup (spec 2026-12-09-import-liste-eleves-design.md).
// Rien n'est écrit en base : l'admin relit et corrige le tableau, puis appelle
// registerStudentsBatch. Le fichier déposé est supprimé après lecture.
exports.extractStudentList = onCall({ region: REGION, secrets: [GEMINI_API_KEY], timeoutSeconds: 120 }, async (request) => {
  const { schoolId, storagePath, mimeType, fileName } = request.data || {};
  requirePedagogicalStaff(request.auth, schoolId);
  const { data: school } = await loadActiveSchoolOrThrow(schoolId);
  if (!storagePath) invalidArgument('storagePath requis.');
  if (!storagePath.startsWith(`schools/${schoolId}/studentImports/`)) {
    invalidArgument('storagePath en dehors du dossier de cet établissement.');
  }

  const file = storage.bucket().file(storagePath);
  const [buffer] = await file.download();
  try {
    const input = await fileToGeminiInput(buffer, mimeType, fileName || storagePath);
    const { students } = await runExtraction({ ...input, buffer });
    const placesRestantes = Math.max(0, (school.maxStudents || 0) - (school.currentStudentCount || 0));
    return { students: normalizeStudentRows(students), placesRestantes };
  } finally {
    await file.delete().catch(() => {});
  }
});

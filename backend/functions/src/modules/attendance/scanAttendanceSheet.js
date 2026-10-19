const { onCall } = require('firebase-functions/v2/https');
const { db, storage } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { requireAttendanceAccess } = require('../../lib/teacherGuard');
const { extractAttendanceSheet, GEMINI_API_KEY } = require('../../services/visionAI');
const { matchGradeRows } = require('../../lib/fuzzyMatch');

// surveillant_general (+ censeur/admin_ecole), ou l'enseignant titulaire de sa propre classe au
// primaire (requireAttendanceAccess) - Scan IA d'une fiche d'appel papier + rapprochement flou,
// même principe que processScannedGradeSheet mais SANS QR : contrairement à une fiche de notes
// (où l'enseignant peut avoir plusieurs classes/matières assignées et pourrait se tromper de
// fiche), ici classId/date sont explicitement choisis dans l'app avant de photographier - le
// contexte est donc déjà connu, pas besoin de le déduire/vérifier via un QR imprimé.
// Réutilise tel quel matchGradeRows (générique sur {rawName, value}) pour le rapprochement.
exports.scanAttendanceSheet = onCall(
  { region: REGION, secrets: [GEMINI_API_KEY], timeoutSeconds: 120 },
  async (request) => {
    const { schoolId, classId, date, storagePath, mimeType } = request.data || {};

    requireRole(request.auth, [ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL, ROLES.ENSEIGNANT]);
    requireSchoolMatch(request.auth, schoolId);
    if (!classId || !date) invalidArgument('classId et date requis.');

    const { data: school } = await loadActiveSchoolOrThrow(schoolId);
    await requireAttendanceAccess(request.auth, schoolId, school.type, classId);
    if (!storagePath) invalidArgument('storagePath requis.');
    if (!storagePath.startsWith(`schools/${schoolId}/attendanceScans/`)) {
      invalidArgument('storagePath en dehors du dossier de scans de cet établissement.');
    }

    const [buffer] = await storage.bucket().file(storagePath).download();

    const studentsSnap = await db.collection(`schools/${schoolId}/students`)
      .where('classId', '==', classId).where('status', '==', 'inscrit').get();
    if (studentsSnap.empty) notFound('Aucun élève inscrit dans cette classe.');

    const students = studentsSnap.docs.map((d) => ({
      studentId: d.id,
      fullName: `${d.data().nom} ${d.data().prenom}`,
    }));

    const detectedRows = await extractAttendanceSheet(buffer, mimeType || 'image/jpeg');
    const { matched, studentsWithoutGrade, unresolvedRows } = matchGradeRows(students, detectedRows);

    return {
      validated: matched.filter((m) => m.confidence >= 0.6 && m.value),
      lowConfidence: matched.filter((m) => m.confidence < 0.6 || !m.value),
      studentsWithoutMark: studentsWithoutGrade,
      unresolvedRows,
      sourceImageStoragePath: storagePath,
      classId,
      date,
    };
  }
);

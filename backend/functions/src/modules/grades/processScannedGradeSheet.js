const { onCall } = require('firebase-functions/v2/https');
const { db, storage } = require('../../config/admin');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument, notFound, failedPrecondition } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { requireGradeEntry } = require('../../lib/teacherGuard');
const { extractGradeSheet, GEMINI_API_KEY } = require('../../services/visionAI');
const { matchGradeRows } = require('../../lib/fuzzyMatch');
const { decodeQrFromImage } = require('../../lib/qrDecode');
const { verify, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');

// enseignant - Scan IA + rapprochement flou (section 9.2, repris de CENAJES AI GRADING).
// Retourne un écran de validation en trois zones : notes reconnues avec confiance, élèves
// sans note détectée, lignes détectées mais non reconnues. Rien n'est encore persisté ici -
// la validation finale se fait via submitValidatedGrades.
//
// Décode aussi le QR imprimé par generateEmptyGradeSheet (école/classe/matière/période/
// séquence) : s'il est présent et lisible, il complète classId/subjectId/periodId/sequenceKey
// manquants, et sert surtout de garde-fou - si l'enseignant a photographié la fiche d'une
// AUTRE classe/matière que celle sélectionnée dans l'app, l'incohérence est détectée ici plutôt
// que de silencieusement enregistrer des notes au mauvais endroit. classId/subjectId restent
// acceptés en paramètres explicites (rétrocompatible) : ils ne deviennent obligatoires que si
// le QR est absent ou illisible.
exports.processScannedGradeSheet = onCall(
  { region: REGION, secrets: [GEMINI_API_KEY, BULLETIN_SIGNING_SECRET], timeoutSeconds: 120 },
  async (request) => {
    const {
      schoolId, storagePath, mimeType,
      classId: classIdInput, subjectId: subjectIdInput, periodId: periodIdInput, sequenceKey: sequenceKeyInput,
    } = request.data || {};

    requireRole(request.auth, [ROLES.ENSEIGNANT, ROLES.SURVEILLANT_GENERAL, ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SECRETAIRE]);
    requireSchoolMatch(request.auth, schoolId);
    await loadActiveSchoolOrThrow(schoolId);
    if (!storagePath) invalidArgument('storagePath requis.');
    if (!storagePath.startsWith(`schools/${schoolId}/gradeSheetScans/`)) {
      invalidArgument('storagePath en dehors du dossier de scans de cet établissement.');
    }

    const [buffer] = await storage.bucket().file(storagePath).download();

    let sheetInfo = null;
    const qrToken = await decodeQrFromImage(buffer);
    if (qrToken) {
      const { valid, payload } = verify(qrToken);
      if (valid && payload.s === schoolId) {
        sheetInfo = { classId: payload.c, subjectId: payload.sub, periodId: payload.p, sequenceKey: payload.sk };
      }
    }

    if (sheetInfo) {
      if (classIdInput && classIdInput !== sheetInfo.classId) {
        failedPrecondition(
          "Le QR de la fiche scannée correspond à une autre classe que celle sélectionnée. Vérifiez la photo envoyée."
        );
      }
      if (subjectIdInput && subjectIdInput !== sheetInfo.subjectId) {
        failedPrecondition(
          "Le QR de la fiche scannée correspond à une autre matière que celle sélectionnée. Vérifiez la photo envoyée."
        );
      }
    }

    const classId = classIdInput || sheetInfo?.classId;
    const subjectId = subjectIdInput || sheetInfo?.subjectId;
    const periodId = periodIdInput || sheetInfo?.periodId || null;
    const sequenceKey = sequenceKeyInput || sheetInfo?.sequenceKey || null;

    if (!classId || !subjectId) {
      invalidArgument(
        'classId et subjectId requis (non détectés automatiquement : QR absent, illisible, ou fiche générée avant son introduction).'
      );
    }

    await requireGradeEntry(request.auth, schoolId, classId, subjectId);

    const studentsSnap = await db.collection(`schools/${schoolId}/students`)
      .where('classId', '==', classId).where('status', '==', 'inscrit').get();
    if (studentsSnap.empty) notFound('Aucun élève inscrit dans cette classe.');

    const students = studentsSnap.docs.map((d) => ({
      studentId: d.id,
      fullName: `${d.data().nom} ${d.data().prenom}`,
    }));

    const detectedRows = await extractGradeSheet(buffer, mimeType || 'image/jpeg');
    const { matched, studentsWithoutGrade, unresolvedRows } = matchGradeRows(students, detectedRows);

    return {
      validated: matched.filter((m) => m.confidence >= 0.6),
      lowConfidence: matched.filter((m) => m.confidence < 0.6),
      studentsWithoutGrade,
      unresolvedRows,
      sourceImageStoragePath: storagePath,
      sheetInfo: { classId, subjectId, periodId, sequenceKey, detectedFromQr: !!sheetInfo },
    };
  }
);

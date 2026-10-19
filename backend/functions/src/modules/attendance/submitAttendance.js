const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { afterAttendanceWrite, inlineTriggersEnabled } = require('../../lib/inlineTriggers');
const { REGION, ROLES } = require('../../config/constants');
const { requireRole, requireSchoolMatch, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');
const { requireAttendanceAccess } = require('../../lib/teacherGuard');

// surveillant_general (+ censeur/admin_ecole en override), ou l'enseignant titulaire de sa
// propre classe au primaire (pas de surveillant général dans ce cas - requireAttendanceAccess) -
// écriture définitive de l'appel du jour, saisi manuellement ou après validation d'un scan
// (scanAttendanceSheet). Un `set()` sur un même classId+date remplace l'appel précédent (une
// correction du jour même écrase, ne fusionne pas) - le trigger onAttendanceWritten recalcule
// le delta sur absenceCount.
exports.submitAttendance = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, date, entries, enteredVia, sourceImageStoragePath } = request.data || {};
  requireRole(request.auth, [ROLES.ADMIN_ECOLE, ROLES.CENSEUR, ROLES.SURVEILLANT_GENERAL, ROLES.ENSEIGNANT]);
  requireSchoolMatch(request.auth, schoolId);
  if (!classId || !date) invalidArgument('classId et date requis.');

  const { data: school } = await loadActiveSchoolOrThrow(schoolId);
  await requireAttendanceAccess(request.auth, schoolId, school.type, classId);

  if (!Array.isArray(entries) || entries.length === 0) invalidArgument('entries (tableau non vide) requis.');
  for (const e of entries) {
    if (!e.studentId || !['present', 'absent'].includes(e.status)) {
      invalidArgument("Chaque entrée doit avoir un studentId et un status ('present' ou 'absent').");
    }
  }

  const studentsSnap = await db.collection(`schools/${schoolId}/students`)
    .where('classId', '==', classId).where('status', '==', 'inscrit').get();
  if (studentsSnap.empty) notFound('Aucun élève inscrit dans cette classe.');
  const validStudentIds = new Set(studentsSnap.docs.map((d) => d.id));
  for (const e of entries) {
    if (!validStudentIds.has(e.studentId)) {
      invalidArgument(`${e.studentId} n'appartient pas à la classe ${classId}.`);
    }
  }

  const attendanceId = `${classId}_${date}`;
  const attendanceRef = db.doc(`schools/${schoolId}/attendance/${attendanceId}`);
  // Serveur autonome uniquement : l'appel précédent du même jour sert au calcul des écarts.
  const before = inlineTriggersEnabled() ? (await attendanceRef.get()).data() ?? null : null;
  await attendanceRef.set({
    classId,
    date,
    entries,
    enteredVia: enteredVia || 'manuel',
    sourceImageStoragePath: sourceImageStoragePath || null,
    enteredBy: request.auth.uid,
    enteredAt: FieldValue.serverTimestamp(),
  });

  await afterAttendanceWrite(schoolId, before, { entries });

  return { attendanceId, count: entries.length };
});

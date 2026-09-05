const { onCall } = require('firebase-functions/v2/https');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireAttendanceStaff, invalidArgument, notFound } = require('../../lib/errors');
const { loadActiveSchoolOrThrow } = require('../../lib/schoolGuard');

// surveillant_general (+ censeur/admin_ecole en override) - écriture définitive de l'appel du
// jour, saisi manuellement ou après validation d'un scan (scanAttendanceSheet). Un `set()` sur
// un même classId+date remplace l'appel précédent (une correction du jour même écrase, ne
// fusionne pas) - le trigger onAttendanceWritten recalcule le delta sur absenceCount.
exports.submitAttendance = onCall({ region: REGION }, async (request) => {
  const { schoolId, classId, date, entries, enteredVia, sourceImageStoragePath } = request.data || {};
  requireAttendanceStaff(request.auth, schoolId);
  await loadActiveSchoolOrThrow(schoolId);

  if (!classId || !date) invalidArgument('classId et date requis.');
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
  await db.doc(`schools/${schoolId}/attendance/${attendanceId}`).set({
    classId,
    date,
    entries,
    enteredVia: enteredVia || 'manuel',
    sourceImageStoragePath: sourceImageStoragePath || null,
    enteredBy: request.auth.uid,
    enteredAt: FieldValue.serverTimestamp(),
  });

  return { attendanceId, count: entries.length };
});

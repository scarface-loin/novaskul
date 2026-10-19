const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { db, FieldValue } = require('../config/admin');
const { REGION, DEFAULT_ATTENDANCE_ALERT_THRESHOLD } = require('../config/constants');
const { sendSms } = require('../services/smsProvider');

// Maintient `student.absenceCount` à jour à partir d'un diff before/after des statuts par élève
// (même principe que onStudentWritten) - une correction du jour ajuste le delta plutôt que de
// tout recompter. Déclenche une alerte (via smsProvider - fournisseur non branché, voir son
// commentaire) au franchissement du seuil de l'école (`attendanceConfig.alertThreshold`), une
// seule fois par franchissement (`absenceAlertSent`), remis à false si une correction fait
// redescendre le compte sous le seuil.
// La logique est une fonction ordinaire, que le serveur autonome (server.js) appelle lui-même
// après l'écriture (voir lib/inlineTriggers.js).
async function handleAttendanceWrite(schoolId, before, after) {
  const beforeStatus = new Map((before?.entries || []).map((e) => [e.studentId, e.status]));
  const afterStatus = new Map((after?.entries || []).map((e) => [e.studentId, e.status]));
  const studentIds = new Set([...beforeStatus.keys(), ...afterStatus.keys()]);

  const schoolSnap = await db.doc(`schools/${schoolId}`).get();
  const threshold = schoolSnap.data()?.attendanceConfig?.alertThreshold || DEFAULT_ATTENDANCE_ALERT_THRESHOLD;

  await Promise.all(Array.from(studentIds).map(async (studentId) => {
    const was = beforeStatus.get(studentId);
    const is = afterStatus.get(studentId);
    const delta = (is === 'absent' ? 1 : 0) - (was === 'absent' ? 1 : 0);
    if (delta === 0) return;

    const studentRef = db.doc(`schools/${schoolId}/students/${studentId}`);
    await studentRef.update({ absenceCount: FieldValue.increment(delta) }).catch(() => {});

    const studentSnap = await studentRef.get();
    if (!studentSnap.exists) return;
    const student = studentSnap.data();
    const absenceCount = student.absenceCount || 0;

    if (absenceCount >= threshold && !student.absenceAlertSent) {
      await studentRef.update({ absenceAlertSent: true });
      const phone = student.parent?.telephone;
      if (phone) {
        await sendSms(
          schoolId,
          phone,
          `${student.nom} ${student.prenom} a atteint ${absenceCount} absences non justifiées.`,
          { studentId, reason: 'absence_threshold' }
        );
      }
    } else if (absenceCount < threshold && student.absenceAlertSent) {
      await studentRef.update({ absenceAlertSent: false });
    }
  }));
}

exports.onAttendanceWritten = onDocumentWritten(
  { document: 'schools/{schoolId}/attendance/{attendanceId}', region: REGION },
  (event) =>
    handleAttendanceWrite(
      event.params.schoolId,
      event.data.before.exists ? event.data.before.data() : null,
      event.data.after.exists ? event.data.after.data() : null
    )
);

exports.handleAttendanceWrite = handleAttendanceWrite;

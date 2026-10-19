// Seuls les triggers sont exportés vers Firebase ; leurs fonctions de traitement
// (handleStudentWrite, handleAttendanceWrite) servent au serveur autonome (lib/inlineTriggers.js).
module.exports = {
  onStudentWritten: require('./onStudentWritten').onStudentWritten,
  onAttendanceWritten: require('./onAttendanceWritten').onAttendanceWritten,
};

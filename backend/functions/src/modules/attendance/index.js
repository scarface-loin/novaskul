module.exports = {
  ...require('./submitAttendance'),
  ...require('./scanAttendanceSheet'),
  ...require('./configureAttendanceSettings'),
  ...require('./submitAbsenceHours'),
};

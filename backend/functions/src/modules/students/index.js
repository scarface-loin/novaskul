module.exports = {
  ...require('./extractRegistrationDocument'),
  ...require('./extractStudentList'),
  ...require('./registerStudent'),
  ...require('./generateRegistrationReceipt'),
  ...require('./updateStudentStatus'),
};

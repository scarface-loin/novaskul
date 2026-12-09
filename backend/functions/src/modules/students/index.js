module.exports = {
  ...require('./extractRegistrationDocument'),
  ...require('./extractStudentList'),
  ...require('./registerStudent'),
  ...require('./registerStudentsBatch'),
  ...require('./generateRegistrationReceipt'),
  ...require('./updateStudentStatus'),
};

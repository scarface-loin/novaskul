module.exports = {
  ...require('./extractRegistrationDocument'),
  ...require('./registerStudent'),
  ...require('./generateRegistrationReceipt'),
  ...require('./updateStudentStatus'),
};

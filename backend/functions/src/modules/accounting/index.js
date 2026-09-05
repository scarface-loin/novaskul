module.exports = {
  ...require('./setStaffSalary'),
  ...require('./recordSalaryPayment'),
  ...require('./addAccountingEntry'),
  ...require('./generateFinancialReport'),
};

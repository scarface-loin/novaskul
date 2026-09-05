module.exports = {
  ...require('./createSchool'),
  ...require('./updateSchoolQuota'),
  ...require('./setSchoolAdminPassword'),
  ...require('./toggleSchoolStatus'),
  ...require('./listSchools'),
  ...require('./setSchoolLogo'),
};

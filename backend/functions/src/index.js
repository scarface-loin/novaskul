const { setGlobalOptions } = require('firebase-functions/v2');
const { REGION } = require('./config/constants');

setGlobalOptions({ region: REGION, maxInstances: 10 });

module.exports = {
  ...require('./modules/superadmin'),
  ...require('./modules/academic'),
  ...require('./modules/teachers'),
  ...require('./modules/students'),
  ...require('./modules/payments'),
  ...require('./modules/accounting'),
  ...require('./modules/grades'),
  ...require('./modules/bulletins'),
  ...require('./modules/leads'),
  ...require('./modules/attendance'),
  ...require('./modules/signup'),
  ...require('./triggers'),
};

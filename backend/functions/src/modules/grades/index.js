module.exports = {
  ...require('./generateEmptyGradeSheet'),
  ...require('./processScannedGradeSheet'),
  ...require('./submitValidatedGrades'),
  ...require('./requestGradeCorrection'),
  ...require('./reviewGradeCorrection'),
  ...require('./listGradeCorrectionRequests'),
};

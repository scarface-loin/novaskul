module.exports = {
  ...require('./computeClassResults'),
  ...require('./generateBulletinPDF'),
  ...require('./confirmAndStoreBulletins'),
  ...require('./verifyBulletin'),
};

const { onCall } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { requireSuperadmin } = require('../../lib/errors');
const { tsToIso } = require('../../lib/timestamps');

// superadmin - Liste et statistiques globales de tous les établissements (section 4)
exports.listSchools = onCall({ region: REGION }, async (request) => {
  requireSuperadmin(request.auth);

  const snap = await db.collection('schools').orderBy('createdAt', 'desc').get();
  const schools = snap.docs.map((doc) => {
    const data = doc.data();
    return {
      schoolId: doc.id,
      name: data.name,
      type: data.type,
      status: data.status,
      adminEmail: data.adminEmail,
      academicYear: data.academicYear,
      maxStudents: data.maxStudents,
      currentStudentCount: data.currentStudentCount || 0,
      quotaUsagePercent: data.maxStudents ? Math.round(((data.currentStudentCount || 0) / data.maxStudents) * 100) : 0,
      createdAt: tsToIso(data.createdAt),
    };
  });

  return {
    schools,
    totals: {
      schoolCount: schools.length,
      activeCount: schools.filter((s) => s.status === 'active').length,
      suspendedCount: schools.filter((s) => s.status === 'suspendu').length,
      totalStudents: schools.reduce((a, s) => a + s.currentStudentCount, 0),
    },
  };
});

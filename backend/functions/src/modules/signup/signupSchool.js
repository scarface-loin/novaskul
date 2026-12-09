const crypto = require('crypto');
const { onCall } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { db, auth, FieldValue } = require('../../config/admin');
const { REGION, MINISTRY_HEADERS, defaultBulletinTemplateConfig } = require('../../config/constants');
const { clientIp } = require('../../lib/clientIp');
const { consumeRateLimit } = require('../../lib/rateLimit');
const { handleSignup } = require('../../lib/signupHandler');
const { escapeHtml } = require('../../lib/htmlEscape');
const { sendEmail } = require('../../services/email');
const { writeDefaultPeriods } = require('../../lib/academicPeriods');

// Inscription en ligne, sans compte préalable (appel PUBLIC) : crée l'établissement au palier
// gratuit Découverte (50 élèves, les 3 espaces) et son compte administrateur, puis prévient le
// propriétaire par e-mail. Les écoles plus grandes passent toujours par une demande de démo.
// Toute la logique est dans lib/signupHandler.js ; ce fichier ne branche que Firebase.
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const LEAD_HASH_SALT = defineSecret('LEAD_HASH_SALT');
const NOTIFY_EMAIL = defineString('NOTIFY_EMAIL');
const NOTIFY_FROM = defineString('NOTIFY_FROM', { default: 'Novaskul <onboarding@resend.dev>' });
const SUPERADMIN_URL = defineString('SUPERADMIN_URL', { default: 'https://nova-aura-admin.web.app' });

exports.signupSchool = onCall({ region: REGION, secrets: [RESEND_API_KEY, LEAD_HASH_SALT] }, (request) =>
  handleSignup(
    { data: request.data, auth: request.auth, ip: request.rawRequest ? clientIp(request.rawRequest) : 'unknown' },
    {
      now: () => Date.now(),
      hashIp: (ip) => crypto.createHmac('sha256', LEAD_HASH_SALT.value()).update(ip).digest('hex').slice(0, 32),
      consumeRateLimit: (key, nowMs, limit) => consumeRateLimit(db, key, nowMs, limit),
      createUser: (input) => auth.createUser(input),
      deleteUser: (uid) => auth.deleteUser(uid),
      setClaims: (uid, claims) => auth.setCustomUserClaims(uid, claims),
      newSchoolId: () => db.collection('schools').doc().id,
      createSchool: (schoolId, data) => {
        const schoolRef = db.doc(`schools/${schoolId}`);
        const batch = db.batch();
        batch.create(schoolRef, {
          ...data,
          ministryHeader: MINISTRY_HEADERS[data.type],
          logoUrl: null,
          logoStoragePath: null,
          bulletinTemplateConfig: defaultBulletinTemplateConfig(data.type),
          createdAt: FieldValue.serverTimestamp(),
        });
        writeDefaultPeriods(batch, schoolRef, data.type, data.academicYear);
        return batch.commit();
      },
      notify: async (s) => {
        const url = `${SUPERADMIN_URL.value().replace(/\/+$/, '')}/etablissements/${s.schoolId}`;
        const lines = [
          `Établissement : ${s.name} (${s.type}, ${s.city})`,
          `Responsable : ${s.adminName}`,
          `E-mail : ${s.email}`,
          `Téléphone : ${s.phone}`,
        ];
        await sendEmail({
          apiKey: RESEND_API_KEY.value(),
          from: NOTIFY_FROM.value(),
          to: NOTIFY_EMAIL.value(),
          subject: `Nouvelle inscription gratuite : ${s.name}`,
          text: `${lines.join('\n')}\n\nFiche : ${url}`,
          html: `<p>Nouvel établissement inscrit au palier gratuit Découverte.</p><ul>${lines
            .map((l) => `<li>${escapeHtml(l)}</li>`)
            .join('')}</ul><p><a href="${escapeHtml(url)}">Ouvrir la fiche</a></p>`,
          idempotencyKey: `signup-${s.schoolId}`,
        });
      },
      log: (level, message, extra) => logger[level](message, extra),
    }
  )
);

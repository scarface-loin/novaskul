const { db, FieldValue } = require('../config/admin');
const logger = require('firebase-functions/logger');

// Fournisseur SMS/WhatsApp non choisi pour l'instant (Africa's Talking, Twilio, un agrégateur
// camerounais... - décision volontairement reportée). Plutôt que de ne rien faire de
// vérifiable, on journalise chaque envoi voulu dans /schools/{schoolId}/smsLog : ça permet de
// tester toute la chaîne (appel -> seuil d'absences -> alerte) dès maintenant, et donne un
// point d'accroche unique à remplacer par un vrai appel HTTP le jour où un fournisseur est
// branché, sans toucher au code appelant (cf. onAttendanceWritten.js).
async function sendSms(schoolId, to, message, context) {
  logger.info(`[sms:pending_provider] ${to} — ${message}`);
  await db.collection(`schools/${schoolId}/smsLog`).add({
    to,
    message,
    ...context,
    status: 'pending_provider',
    createdAt: FieldValue.serverTimestamp(),
  });
}

module.exports = { sendSms };

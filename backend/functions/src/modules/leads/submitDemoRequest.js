const crypto = require('crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { db, FieldValue } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { handleDemoRequest, corsHeaders, isAllowedOrigin } = require('../../lib/demoRequestHandler');
const { rateLimitKey, consumeRateLimit } = require('../../lib/rateLimit');
const { buildLeadEmail } = require('../../lib/leadEmail');
const { sendEmail } = require('../../services/email');

// Endpoint PUBLIC appelé en `fetch` par le site vitrine Novaskul : enregistre la demande de démo
// dans /leads/{requestId}, limite le débit par empreinte d'IP et prévient le propriétaire par
// e-mail (Resend). Toute la logique vit dans lib/demoRequestHandler.js ; ce fichier ne fait que
// brancher Firestore, Resend et les paramètres de déploiement (spec §7.2).
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const LEAD_HASH_SALT = defineSecret('LEAD_HASH_SALT');
const NOTIFY_EMAIL = defineString('NOTIFY_EMAIL');
const NOTIFY_FROM = defineString('NOTIFY_FROM', { default: 'Novaskul <onboarding@resend.dev>' });
const SITE_ORIGINS = defineString('SITE_ORIGINS', {
  default: 'https://novaskul.com,https://www.novaskul.com,http://localhost:4321',
});
const SUPERADMIN_URL = defineString('SUPERADMIN_URL', { default: 'https://nova-aura-admin.web.app' });

const ALREADY_EXISTS = 6; // code gRPC renvoyé par `create()` sur un document existant

function parseOrigins(raw) {
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

// Meilleur effort : derrière le proxy Google, `req.ip` est l'IP du client ; à défaut, première
// adresse de X-Forwarded-For. Une IP falsifiée ou partagée (NAT) limite la protection, c'est assumé.
function clientIp(req) {
  const forwarded = (req.get('x-forwarded-for') || '').split(',')[0].trim();
  return req.ip || forwarded || 'unknown';
}

// Taille déclarée par le client, ou à défaut taille réelle du corps reçu : on retient la plus
// grande des deux, un en-tête Content-Length mensonger ne doit pas contourner la limite.
function contentLength(req) {
  const declared = Number(req.get('content-length'));
  const actual = req.rawBody?.length ?? 0;
  return Math.max(Number.isFinite(declared) ? declared : 0, actual);
}

// HMAC-SHA256 de l'IP avec LEAD_HASH_SALT, tronqué à 32 caractères hexadécimaux : l'IP en clair
// n'est jamais stockée.
function hashIp(ip) {
  return crypto.createHmac('sha256', LEAD_HASH_SALT.value()).update(ip).digest('hex').slice(0, 32);
}

function buildDeps(allowedOrigins) {
  return {
    allowedOrigins,
    now: () => Date.now(),
    hashIp,
    consumeRateLimit: (ipHash, nowMs) => consumeRateLimit(db, rateLimitKey(ipHash, nowMs), nowMs),
    async createLead(leadId, data) {
      try {
        await db.doc(`leads/${leadId}`).create({
          ...data,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return 'created';
      } catch (err) {
        if (err.code === ALREADY_EXISTS || err.code === 'already-exists') return 'exists';
        throw err;
      }
    },
    async notify(leadId, lead) {
      const { subject, html, text } = buildLeadEmail(lead, leadId, SUPERADMIN_URL.value());
      await sendEmail({
        apiKey: RESEND_API_KEY.value(),
        from: NOTIFY_FROM.value(),
        to: NOTIFY_EMAIL.value(),
        subject,
        html,
        text,
        idempotencyKey: `lead-${leadId}`,
      });
    },
    async recordNotification(leadId, result) {
      await db.doc(`leads/${leadId}`).update(
        result.ok ? { notifiedAt: FieldValue.serverTimestamp() } : { notifyError: result.error },
      );
    },
    log(level, message, extra) {
      logger[level](message, extra);
    },
  };
}

exports.submitDemoRequest = onRequest(
  { region: REGION, secrets: [RESEND_API_KEY, LEAD_HASH_SALT] },
  async (req, res) => {
    const origin = req.get('origin');
    const allowedOrigins = parseOrigins(SITE_ORIGINS.value());
    res.set(corsHeaders(origin, allowedOrigins));

    // Pré-vol CORS : 204 pour une origine autorisée, 403 sinon.
    if (req.method === 'OPTIONS') {
      if (isAllowedOrigin(origin, allowedOrigins)) res.status(204).send('');
      else res.status(403).json({ error: 'forbidden' });
      return;
    }

    try {
      const { status, body } = await handleDemoRequest(
        { method: req.method, origin, contentLength: contentLength(req), body: req.body, ip: clientIp(req) },
        buildDeps(allowedOrigins),
      );
      res.status(status).json(body);
    } catch (err) {
      logger.error('submitDemoRequest: erreur inattendue', { error: String(err?.message ?? err) });
      res.status(500).json({ error: 'internal' });
    }
  },
);

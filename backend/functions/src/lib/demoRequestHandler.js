// Logique de la fonction publique `submitDemoRequest` (spec §7.2), sans aucune dépendance à
// Firebase : tout ce qui touche au monde extérieur (horloge, hachage d'IP, Firestore, e-mail,
// logs) est injecté via `deps`. L'enveloppe `modules/leads/submitDemoRequest.js` branche les
// vraies implémentations ; les tests passent des faux (`node --test`, sans `npm install`).
const { isSpam, validateLead } = require('./leadValidation');

const MAX_BODY_BYTES = 10 * 1024;
const MAX_NOTIFY_ERROR_LENGTH = 500;
// Durée de conservation d'une demande de démo (politique de confidentialité du site : 12 mois).
// Le champ `expiresAt` est couvert par une politique TTL Firestore (cf. firestore.indexes.json).
const LEAD_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isAllowedOrigin(origin, allowedOrigins) {
  return typeof origin === 'string' && origin !== '' && allowedOrigins.includes(origin);
}

// En-têtes CORS : l'origine n'est reflétée que si elle figure dans la liste autorisée.
// `Vary: Origin` est toujours présent (la réponse dépend de l'en-tête Origin).
function corsHeaders(origin, allowedOrigins) {
  if (!isAllowedOrigin(origin, allowedOrigins)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '3600',
  };
}

const reply = (status, body) => ({ status, body });

// Traite une demande de démo.
//   req  = { method, origin, contentLength, body, ip }
//   deps = { allowedOrigins, now, hashIp, consumeRateLimit, consumeGlobalRateLimit, createLead,
//            notify, recordNotification, log }   (cf. plan, Tâche 3)
//   → { status, body }
// Ordre : méthode → origine → taille → corps → anti-spam → validation → limite de débit par IP
// → plafond global → création → notification. Les rejets précoces n'écrivent jamais rien.
async function handleDemoRequest(req, deps) {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  if (!isAllowedOrigin(req.origin, deps.allowedOrigins)) return reply(403, { error: 'forbidden' });
  if (req.contentLength > MAX_BODY_BYTES) return reply(413, { error: 'payload_too_large' });
  if (!isPlainObject(req.body)) {
    return reply(400, { error: 'validation', fields: { _body: 'invalid' } });
  }

  const nowMs = deps.now();

  // Robot probable : on répond comme si tout allait bien, sans rien enregistrer, pour ne pas
  // renseigner l'attaquant.
  if (isSpam(req.body, nowMs)) return reply(201, { ok: true });

  const validation = validateLead(req.body, nowMs);
  if (!validation.ok) return reply(400, { error: 'validation', fields: validation.fields });
  const { lead } = validation;
  const leadId = lead.requestId;

  let created;
  try {
    const ipHash = deps.hashIp(req.ip);
    // Seau par IP d'abord : une demande refusée pour cette IP ne consomme pas le plafond global.
    if (!(await deps.consumeRateLimit(ipHash, nowMs))) return reply(429, { error: 'rate_limited' });
    if (!(await deps.consumeGlobalRateLimit(nowMs))) return reply(429, { error: 'rate_limited' });

    created = await deps.createLead(leadId, {
      ...lead,
      status: 'nouveau',
      notes: [],
      ipHash,
      convertedSchoolId: null,
      notifiedAt: null,
      notifyError: null,
      // `Date` : le SDK Admin la convertit en Timestamp Firestore, type requis par la politique TTL.
      expiresAt: new Date(nowMs + LEAD_RETENTION_MS),
    });
  } catch (err) {
    deps.log('error', 'submitDemoRequest: échec de la création de la demande', {
      leadId,
      error: String(err?.message ?? err),
    });
    return reply(500, { error: 'internal' });
  }

  // Renvoi d'une demande déjà enregistrée (même requestId) : succès idempotent, pas de second e-mail.
  if (created === 'exists') return reply(201, { ok: true });

  // La demande est enregistrée : aucun échec de notification ne doit plus la faire échouer.
  let outcome;
  try {
    await deps.notify(leadId, lead);
    outcome = { ok: true };
  } catch (err) {
    const error = String(err?.message ?? err).slice(0, MAX_NOTIFY_ERROR_LENGTH);
    deps.log('warn', "submitDemoRequest: échec de la notification par e-mail", { leadId, error });
    outcome = { ok: false, error };
  }
  try {
    await deps.recordNotification(leadId, outcome);
  } catch (err) {
    deps.log('error', "submitDemoRequest: impossible d'enregistrer le résultat de la notification", {
      leadId,
      error: String(err?.message ?? err),
    });
  }

  return reply(201, { ok: true });
}

module.exports = { MAX_BODY_BYTES, LEAD_RETENTION_MS, isAllowedOrigin, corsHeaders, handleDemoRequest };

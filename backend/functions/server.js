// Serveur autonome Novaskul : fait tourner les mêmes fonctions que Cloud Functions sur
// n'importe quel hébergeur Node (Render, Koyeb, un VPS...), pour un projet Firebase resté sur
// l'offre gratuite Spark (Firestore, Auth et Hosting sans facturation ; ni Cloud Functions ni
// Cloud Storage). Rien n'est réécrit : chaque fonction `onCall` est exécutée par son propre
// gestionnaire (`fn.run`), derrière le protocole HTTP des fonctions appelables de Firebase, que
// le SDK web sait viser avec `httpsCallableFromURL`.
//
//   POST /call/<nom>        fonctions appelables (jeton Firebase dans Authorization: Bearer)
//   ALL  /http/<nom>        fonctions HTTP (submitDemoRequest, verifyBulletin)
//   POST /files/upload      dépôt d'une image (?path=...), mêmes règles que storage.rules
//   GET  /files/url         lien de lecture temporaire d'un fichier (?path=...)
//   GET  /healthz           état du serveur
//
// Les triggers Firestore n'existent pas ici : INLINE_TRIGGERS=true fait exécuter leur logique
// par les fonctions qui écrivent (lib/inlineTriggers.js). Variables : voir backend/README.md.
const express = require('express');

// Valeurs par défaut des paramètres `defineString` : Cloud Functions les applique au
// déploiement, un serveur ordinaire doit le faire lui-même.
const PARAM_DEFAULTS = {
  NOTIFY_FROM: 'Novaskul <onboarding@resend.dev>',
  SITE_ORIGINS: 'https://novaskul.com,https://www.novaskul.com,http://localhost:4321',
  SUPERADMIN_URL: 'https://nova-aura-admin.web.app',
};

function applyEnvDefaults(env = process.env) {
  for (const [name, value] of Object.entries(PARAM_DEFAULTS)) {
    if (!env[name]) env[name] = value;
  }
  env.INLINE_TRIGGERS = 'true';
}

function parseOrigins(raw) {
  return (raw || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Classe les exports de src/index.js en fonctions appelables et fonctions HTTP. */
function collectFunctions(exportsObj) {
  const callables = new Map();
  const http = new Map();
  for (const [name, fn] of Object.entries(exportsObj)) {
    const endpoint = fn?.__endpoint;
    if (!endpoint) continue;
    if (endpoint.callableTrigger && typeof fn.run === 'function') callables.set(name, fn);
    else if (endpoint.httpsTrigger) http.set(name, fn);
  }
  return { callables, http };
}

const ERROR_STATUS = {
  'invalid-argument': 400,
  'failed-precondition': 400,
  'out-of-range': 400,
  unauthenticated: 401,
  'permission-denied': 403,
  'not-found': 404,
  aborted: 409,
  'already-exists': 409,
  'resource-exhausted': 429,
  cancelled: 499,
  unimplemented: 501,
  unavailable: 503,
  'deadline-exceeded': 504,
};

/** Erreur au format du protocole appelable : le SDK web la retransforme en FunctionsError. */
function toCallableError(err) {
  if (err && typeof err.code === 'string' && typeof err.toJSON === 'function' && err.httpErrorCode) {
    return { httpStatus: ERROR_STATUS[err.code] ?? 500, body: { error: err.toJSON() } };
  }
  return { httpStatus: 500, body: { error: { status: 'INTERNAL', message: 'INTERNAL' } } };
}

async function authFromRequest(req, verifyIdToken) {
  const header = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  try {
    const token = await verifyIdToken(match[1]);
    return { uid: token.uid, token };
  } catch {
    return undefined; // jeton présent mais invalide
  }
}

/**
 * Application Express. `deps` est injecté pour les tests :
 * { functions, verifyIdToken, storage, appOrigins, log }.
 */
function createApp({ functions, verifyIdToken, storage, appOrigins, log = console }) {
  const { canRead, canWrite, MAX_IMAGE_BYTES } = require('./src/lib/fileAccess');
  const { callables, http } = collectFunctions(functions);
  const app = express();
  app.disable('x-powered-by');
  // Hébergeurs (Render...) derrière un proxy : l'IP cliente est dans X-Forwarded-For,
  // lu par lib/clientIp.js comme sur Cloud Functions.
  app.set('trust proxy', true);

  // CORS des applications (callables et fichiers) ; les fonctions HTTP gèrent le leur.
  const allowed = new Set(appOrigins);
  const appCors = (req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowed.has(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Max-Age', '3600');
    }
    if (req.method === 'OPTIONS') return res.status(origin && allowed.has(origin) ? 204 : 403).end();
    next();
  };

  app.get('/healthz', (req, res) => res.json({ ok: true, callables: callables.size, http: http.size }));

  app.use('/call', appCors);
  app.post('/call/:name', express.json({ limit: '15mb' }), async (req, res) => {
    const fn = callables.get(req.params.name);
    if (!fn) return res.status(404).json({ error: { status: 'NOT_FOUND', message: 'Fonction inconnue.' } });
    const auth = await authFromRequest(req, verifyIdToken);
    if (auth === undefined) {
      return res.status(401).json({ error: { status: 'UNAUTHENTICATED', message: 'Jeton invalide ou expiré.' } });
    }
    if (!req.body || typeof req.body !== 'object' || !('data' in req.body)) {
      return res.status(400).json({ error: { status: 'INVALID_ARGUMENT', message: 'Corps de requête invalide.' } });
    }
    try {
      const result = await fn.run({ data: req.body.data, auth: auth ?? undefined, rawRequest: req, acceptsStreaming: false });
      res.json({ result: result === undefined ? null : result });
    } catch (err) {
      const { httpStatus, body } = toCallableError(err);
      if (httpStatus === 500) log.error(`/call/${req.params.name}`, err);
      res.status(httpStatus).json(body);
    }
  });

  app.use('/files', appCors);
  app.post(
    '/files/upload',
    express.raw({ type: () => true, limit: MAX_IMAGE_BYTES + 1024 }),
    async (req, res) => {
      const auth = await authFromRequest(req, verifyIdToken);
      if (!auth) return res.status(401).json({ error: 'unauthenticated' });
      const path = String(req.query.path || '');
      const contentType = req.get('content-type') || '';
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!canWrite(auth, path, { contentType, size: body.length })) return res.status(403).json({ error: 'forbidden' });
      try {
        await storage.bucket().file(path).save(body, { contentType });
        res.status(201).json({ path });
      } catch (err) {
        log.error('/files/upload', err);
        res.status(500).json({ error: 'internal' });
      }
    }
  );
  app.get('/files/url', async (req, res) => {
    const auth = await authFromRequest(req, verifyIdToken);
    const path = String(req.query.path || '');
    if (!canRead(auth || null, path)) return res.status(auth ? 403 : 401).json({ error: 'forbidden' });
    try {
      const [url] = await storage.bucket().file(path).getSignedUrl({ action: 'read', expires: Date.now() + 3600_000 });
      res.json({ url });
    } catch (err) {
      log.error('/files/url', err);
      res.status(500).json({ error: 'internal' });
    }
  });

  // Fonctions HTTP : appelées telles quelles (req, res), avec le corps brut que Cloud Functions
  // fournit dans req.rawBody.
  const rawAndParsed = express.json({
    limit: '64kb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  });
  app.all('/http/:name', rawAndParsed, async (req, res) => {
    const fn = http.get(req.params.name);
    if (!fn) return res.status(404).send('Not found');
    try {
      await fn(req, res);
    } catch (err) {
      log.error(`/http/${req.params.name}`, err);
      if (!res.headersSent) res.status(500).send('Erreur interne');
    }
  });

  // Corps JSON invalide ou trop gros : réponse propre au lieu de la page d'erreur d'Express.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || err.statusCode || 500;
    if (req.path.startsWith('/call/')) {
      return res.status(status).json({ error: { status: status === 413 ? 'RESOURCE_EXHAUSTED' : 'INVALID_ARGUMENT', message: 'Requête invalide.' } });
    }
    res.status(status).json({ error: status === 413 ? 'payload_too_large' : 'invalid_request' });
  });

  return app;
}

if (require.main === module) {
  applyEnvDefaults();
  const { auth, storage } = require('./src/config/admin');
  const functions = require('./src/index');
  const appOrigins = parseOrigins(process.env.APP_ORIGINS);
  const app = createApp({ functions, verifyIdToken: (t) => auth.verifyIdToken(t), storage, appOrigins });
  const port = Number(process.env.PORT) || 8080;
  app.listen(port, () => {
    const { callables, http } = collectFunctions(functions);
    console.log(`Novaskul API : port ${port}, ${callables.size} fonctions appelables, ${http.size} fonctions HTTP.`);
  });
}

module.exports = { createApp, collectFunctions, toCallableError, applyEnvDefaults, parseOrigins };

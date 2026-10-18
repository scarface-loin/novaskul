const test = require('node:test');
const assert = require('node:assert/strict');

const {
  handleDemoRequest,
  corsHeaders,
  isAllowedOrigin,
  LEAD_RETENTION_MS,
} = require('../src/lib/demoRequestHandler');
const { validateLead } = require('../src/lib/leadValidation');

// Horodatage fixe (ms) : le résultat des tests ne dépend pas de l'horloge.
const NOW = Date.UTC(2026, 9, 18, 12, 0, 0);
const ALLOWED = ['https://novaskul.com'];
const REQUEST_ID = '3f0c8a52-9b1e-4c7d-8a2f-6d5e4c3b2a10';
const IP = '203.0.113.7';

const validBody = (patch = {}) => ({
  requestId: REQUEST_ID,
  fullName: 'Marie Ngo',
  role: 'directeur',
  schoolName: "Collège Saint-Joseph d'Ébolowa",
  city: 'Ebolowa',
  schoolType: 'secondaire',
  studentRange: '301-800',
  interests: ['pedagogie', 'finances'],
  phone: '6 99 12 34 56',
  email: 'marie@example.com',
  message: 'Nous aimerions une démonstration.',
  consent: true,
  locale: 'fr',
  sourcePage: '/tarifs',
  quote: { students: 420, espaces: ['pedagogie', 'finances'], period: 'annee' },
  website: '',
  renderedAt: NOW - 10_000,
  ...patch,
});

const makeReq = (patch = {}) => ({
  method: 'POST',
  origin: 'https://novaskul.com',
  contentLength: 600,
  body: validBody(),
  ip: IP,
  ...patch,
});

// Faux `deps` qui enregistrent leurs appels. `behavior` pilote les cas d'échec :
//   rateLimit  true | false | Error      globalRateLimit true | false | Error
//   createLead 'created' | 'exists' | Error
//   notify     undefined | Error         recordNotification undefined | Error
function makeDeps(behavior = {}) {
  const calls = {
    hashIp: [],
    consumeRateLimit: [],
    consumeGlobalRateLimit: [],
    createLead: [],
    notify: [],
    recordNotification: [],
    log: [],
  };
  const settle = (value) => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value));
  const deps = {
    allowedOrigins: ALLOWED,
    now: () => NOW,
    hashIp: (ip) => {
      calls.hashIp.push(ip);
      return 'h';
    },
    consumeRateLimit: (ipHash, nowMs) => {
      calls.consumeRateLimit.push([ipHash, nowMs]);
      return settle(behavior.rateLimit ?? true);
    },
    consumeGlobalRateLimit: (nowMs) => {
      calls.consumeGlobalRateLimit.push([nowMs]);
      return settle(behavior.globalRateLimit ?? true);
    },
    createLead: (id, data) => {
      calls.createLead.push([id, data]);
      return settle(behavior.createLead ?? 'created');
    },
    notify: (id, lead) => {
      calls.notify.push([id, lead]);
      return settle(behavior.notify);
    },
    recordNotification: (id, result) => {
      calls.recordNotification.push([id, result]);
      return settle(behavior.recordNotification);
    },
    log: (level, message, extra) => {
      calls.log.push({ level, message, extra });
    },
  };
  return { deps, calls };
}

const assertNothingWritten = (calls) => {
  assert.equal(calls.consumeRateLimit.length, 0);
  assert.equal(calls.consumeGlobalRateLimit.length, 0);
  assert.equal(calls.createLead.length, 0);
  assert.equal(calls.notify.length, 0);
  assert.equal(calls.recordNotification.length, 0);
};

// ---------------------------------------------------------------------------------------
// Rejets avant toute lecture du corps
// ---------------------------------------------------------------------------------------

test('méthode autre que POST → 405', async () => {
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const { deps, calls } = makeDeps();
    const r = await handleDemoRequest(makeReq({ method }), deps);
    assert.equal(r.status, 405);
    assert.deepEqual(r.body, { error: 'method_not_allowed' });
    assertNothingWritten(calls);
  }
});

test('origine non autorisée ou absente → 403', async () => {
  for (const origin of ['https://evil.com', undefined, '', 'https://novaskul.com.evil.com']) {
    const { deps, calls } = makeDeps();
    const r = await handleDemoRequest(makeReq({ origin }), deps);
    assert.equal(r.status, 403, `origine ${String(origin)}`);
    assert.deepEqual(r.body, { error: 'forbidden' });
    assertNothingWritten(calls);
  }
});

test('corps de plus de 10 Ko → 413 ; exactement 10 Ko accepté', async () => {
  const { deps, calls } = makeDeps();
  const r = await handleDemoRequest(makeReq({ contentLength: 20_000 }), deps);
  assert.equal(r.status, 413);
  assert.deepEqual(r.body, { error: 'payload_too_large' });
  assertNothingWritten(calls);

  const ok = makeDeps();
  assert.equal((await handleDemoRequest(makeReq({ contentLength: 10_240 }), ok.deps)).status, 201);
  const tooBig = makeDeps();
  assert.equal((await handleDemoRequest(makeReq({ contentLength: 10_241 }), tooBig.deps)).status, 413);
});

test('corps absent, tableau ou chaîne → 400 validation _body', async () => {
  for (const body of [null, undefined, [], 'x', 42]) {
    const { deps, calls } = makeDeps();
    const r = await handleDemoRequest(makeReq({ body }), deps);
    assert.equal(r.status, 400);
    assert.deepEqual(r.body, { error: 'validation', fields: { _body: 'invalid' } });
    assertNothingWritten(calls);
  }
});

// ---------------------------------------------------------------------------------------
// Anti-spam, validation, limite de débit
// ---------------------------------------------------------------------------------------

test('honeypot rempli → 201 { ok: true } sans rien enregistrer', async () => {
  const { deps, calls } = makeDeps();
  const r = await handleDemoRequest(makeReq({ body: validBody({ website: 'x' }) }), deps);
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { ok: true });
  assertNothingWritten(calls);
});

test('formulaire rempli trop vite ou page trop ancienne → 201 sans rien enregistrer', async () => {
  for (const renderedAt of [NOW - 1000, NOW - 25 * 60 * 60 * 1000, undefined]) {
    const { deps, calls } = makeDeps();
    const r = await handleDemoRequest(makeReq({ body: validBody({ renderedAt }) }), deps);
    assert.equal(r.status, 201);
    assert.deepEqual(r.body, { ok: true });
    assertNothingWritten(calls);
  }
});

test('champ invalide → 400 validation avec le code du champ, sans limite de débit consommée', async () => {
  const { deps, calls } = makeDeps();
  const r = await handleDemoRequest(makeReq({ body: validBody({ phone: '12345' }) }), deps);
  assert.equal(r.status, 400);
  assert.deepEqual(r.body, { error: 'validation', fields: { phone: 'invalid' } });
  assertNothingWritten(calls);
});

test('limite de débit par IP atteinte → 429, aucune création, plafond global non consommé', async () => {
  const { deps, calls } = makeDeps({ rateLimit: false });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 429);
  assert.deepEqual(r.body, { error: 'rate_limited' });
  assert.deepEqual(calls.consumeRateLimit, [['h', NOW]]);
  assert.equal(calls.consumeGlobalRateLimit.length, 0);
  assert.equal(calls.createLead.length, 0);
  assert.equal(calls.notify.length, 0);
});

test('plafond global atteint → 429, aucune création ni notification', async () => {
  const { deps, calls } = makeDeps({ globalRateLimit: false });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 429);
  assert.deepEqual(r.body, { error: 'rate_limited' });
  assert.deepEqual(calls.consumeRateLimit, [['h', NOW]]);
  assert.deepEqual(calls.consumeGlobalRateLimit, [[NOW]]);
  assert.equal(calls.createLead.length, 0);
  assert.equal(calls.notify.length, 0);
  assert.equal(calls.recordNotification.length, 0);
});

test('cas nominal : le seau par IP puis le plafond global sont consommés avant la création', async () => {
  const { deps, calls } = makeDeps();
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 201);
  assert.deepEqual(calls.consumeRateLimit, [['h', NOW]]);
  assert.deepEqual(calls.consumeGlobalRateLimit, [[NOW]]);
  assert.equal(calls.createLead.length, 1);
});

// ---------------------------------------------------------------------------------------
// Création et notification
// ---------------------------------------------------------------------------------------

test('cas nominal → 201 ; demande enregistrée puis e-mail envoyé et tracé', async () => {
  const { deps, calls } = makeDeps();
  const r = await handleDemoRequest(makeReq(), deps);

  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { ok: true });

  const { lead } = validateLead(validBody(), NOW);
  assert.deepEqual(calls.hashIp, [IP]);
  assert.deepEqual(calls.consumeRateLimit, [['h', NOW]]);

  assert.equal(calls.createLead.length, 1);
  const [leadId, data] = calls.createLead[0];
  assert.equal(leadId, REQUEST_ID);
  assert.deepEqual(data, {
    ...lead,
    status: 'nouveau',
    notes: [],
    ipHash: 'h',
    convertedSchoolId: null,
    notifiedAt: null,
    notifyError: null,
    // Conservation de 12 mois : la demande expire (TTL Firestore) un an après son envoi.
    expiresAt: new Date(NOW + LEAD_RETENTION_MS),
  });
  assert.equal(LEAD_RETENTION_MS, 365 * 24 * 60 * 60 * 1000);
  // L'IP en clair n'est jamais stockée.
  assert.ok(!JSON.stringify(data).includes(IP));
  // L'honeypot et l'horodatage de rendu ne sont pas conservés.
  assert.ok(!('website' in data));
  assert.ok(!('renderedAt' in data));

  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0][0], REQUEST_ID);
  assert.deepEqual(calls.notify[0][1], lead);
  assert.deepEqual(calls.recordNotification, [[REQUEST_ID, { ok: true }]]);
  assert.equal(calls.log.filter((l) => l.level === 'error').length, 0);
});

test('demande déjà enregistrée (renvoi) → 201 sans nouvelle notification', async () => {
  const { deps, calls } = makeDeps({ createLead: 'exists' });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { ok: true });
  assert.equal(calls.createLead.length, 1);
  assert.equal(calls.notify.length, 0);
  assert.equal(calls.recordNotification.length, 0);
});

test("échec de l'e-mail → 201 et l'erreur est notée sur la demande", async () => {
  const { deps, calls } = makeDeps({ notify: new Error('boom') });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { ok: true });
  assert.deepEqual(calls.recordNotification, [[REQUEST_ID, { ok: false, error: 'boom' }]]);
  assert.ok(calls.log.some((l) => l.level === 'warn'));
});

test("échec de l'enregistrement de la notification → 201, journalisé", async () => {
  const { deps, calls } = makeDeps({ recordNotification: new Error('write failed') });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, { ok: true });
  // L'e-mail est parti : on ne note pas un faux échec d'envoi.
  assert.deepEqual(calls.recordNotification, [[REQUEST_ID, { ok: true }]]);
  assert.ok(calls.log.some((l) => l.level === 'error'));
});

test('échec de la création → 500 internal, détail uniquement dans les logs', async () => {
  const { deps, calls } = makeDeps({ createLead: new Error('firestore down') });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { error: 'internal' });
  assert.ok(calls.log.some((l) => l.level === 'error'));
  assert.equal(calls.notify.length, 0);
});

test('échec de la limite de débit (erreur technique) → 500 internal', async () => {
  const { deps, calls } = makeDeps({ rateLimit: new Error('tx aborted') });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { error: 'internal' });
  assert.ok(calls.log.some((l) => l.level === 'error'));
  assert.equal(calls.createLead.length, 0);
});

test('échec du plafond global (erreur technique) → 500 internal', async () => {
  const { deps, calls } = makeDeps({ globalRateLimit: new Error('tx aborted') });
  const r = await handleDemoRequest(makeReq(), deps);
  assert.equal(r.status, 500);
  assert.deepEqual(r.body, { error: 'internal' });
  assert.ok(calls.log.some((l) => l.level === 'error'));
  assert.equal(calls.createLead.length, 0);
});

// ---------------------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------------------

test('corsHeaders : origine autorisée', () => {
  assert.deepEqual(corsHeaders('https://novaskul.com', ALLOWED), {
    'Access-Control-Allow-Origin': 'https://novaskul.com',
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '3600',
  });
});

test('corsHeaders : origine refusée ou absente → seulement Vary', () => {
  assert.deepEqual(corsHeaders('https://evil.com', ALLOWED), { Vary: 'Origin' });
  assert.deepEqual(corsHeaders(undefined, ALLOWED), { Vary: 'Origin' });
  assert.ok(!('Access-Control-Allow-Origin' in corsHeaders('https://evil.com', ALLOWED)));
});

test('isAllowedOrigin : comparaison exacte', () => {
  assert.equal(isAllowedOrigin('https://novaskul.com', ALLOWED), true);
  assert.equal(isAllowedOrigin('https://novaskul.com/', ALLOWED), false);
  assert.equal(isAllowedOrigin(undefined, ALLOWED), false);
  assert.equal(isAllowedOrigin('https://novaskul.com', []), false);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { createApp, collectFunctions, applyEnvDefaults } = require('../server');

// Vraies fonctions firebase-functions (pas des imitations) : le serveur doit les servir sans
// rien savoir de leur contenu.
const functions = {
  echo: onCall((request) => ({ data: request.data, uid: request.auth?.uid ?? null, role: request.auth?.token.role ?? null })),
  fails: onCall(() => {
    throw new HttpsError('failed-precondition', 'Quota atteint.', { reason: 'quota' });
  }),
  crashes: onCall(() => {
    throw new Error('détail interne à ne pas montrer');
  }),
  ping: onRequest((req, res) => res.status(200).json({ method: req.method, rawBodyLength: req.rawBody?.length ?? 0 })),
};

const saved = [];
const storage = {
  bucket: () => ({
    file: (path) => ({
      save: async (buffer, options) => saved.push({ path, size: buffer.length, contentType: options.contentType }),
      getSignedUrl: async () => [`https://files.example/${path}?sig=1`],
    }),
  }),
};

const verifyIdToken = async (token) => {
  if (token === 'prof') return { uid: 'p1', role: 'enseignant', schoolId: 's1' };
  if (token === 'admin') return { uid: 'a1', role: 'admin_ecole', schoolId: 's1' };
  throw new Error('jeton invalide');
};

const silent = { error: () => {} };

async function withServer(fn) {
  const app = createApp({ functions, verifyIdToken, storage, appOrigins: ['https://app.example'], log: silent });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

const post = (url, body, headers = {}) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('collectFunctions : appelables et HTTP séparées, le reste ignoré', () => {
  const { callables, http } = collectFunctions({ ...functions, helper: () => {}, constant: 3 });
  assert.deepEqual([...callables.keys()].sort(), ['crashes', 'echo', 'fails']);
  assert.deepEqual([...http.keys()], ['ping']);
});

test('applyEnvDefaults : valeurs par défaut et triggers en ligne', () => {
  const env = { NOTIFY_FROM: 'Moi <moi@x.com>' };
  applyEnvDefaults(env);
  assert.equal(env.NOTIFY_FROM, 'Moi <moi@x.com>');
  assert.ok(env.SITE_ORIGINS.includes('novaskul.com'));
  assert.equal(env.INLINE_TRIGGERS, 'true');
});

test('protocole appelable : données, utilisateur et claims transmis', () =>
  withServer(async (base) => {
    const res = await post(`${base}/call/echo`, { data: { x: 1 } }, { Authorization: 'Bearer prof' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { result: { data: { x: 1 }, uid: 'p1', role: 'enseignant' } });

    const anonymous = await post(`${base}/call/echo`, { data: null });
    assert.deepEqual((await anonymous.json()).result.uid, null);
  }));

test('erreurs : HttpsError transmise, erreur inattendue masquée, jeton invalide refusé', () =>
  withServer(async (base) => {
    const fails = await post(`${base}/call/fails`, { data: {} });
    assert.equal(fails.status, 400);
    assert.deepEqual(await fails.json(), {
      error: { status: 'FAILED_PRECONDITION', message: 'Quota atteint.', details: { reason: 'quota' } },
    });

    const crashes = await post(`${base}/call/crashes`, { data: {} });
    assert.equal(crashes.status, 500);
    assert.deepEqual(await crashes.json(), { error: { status: 'INTERNAL', message: 'INTERNAL' } });

    const badToken = await post(`${base}/call/echo`, { data: {} }, { Authorization: 'Bearer faux' });
    assert.equal(badToken.status, 401);

    assert.equal((await post(`${base}/call/inconnue`, { data: {} })).status, 404);
    assert.equal((await post(`${base}/call/echo`, { autre: 1 })).status, 400);
  }));

test('CORS : origine autorisée seulement', () =>
  withServer(async (base) => {
    const ok = await fetch(`${base}/call/echo`, { method: 'OPTIONS', headers: { Origin: 'https://app.example' } });
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://app.example');
    const ko = await fetch(`${base}/call/echo`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
    assert.equal(ko.status, 403);
  }));

test('fichiers : dépôt soumis aux règles, lien de lecture signé', () =>
  withServer(async (base) => {
    const upload = (path, token, type = 'image/jpeg') =>
      fetch(`${base}/files/upload?path=${encodeURIComponent(path)}`, {
        method: 'POST',
        headers: { 'Content-Type': type, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: Buffer.from('image'),
      });
    assert.equal((await upload('schools/s1/gradeSheetScans/p1/f.jpg', 'prof')).status, 201);
    assert.deepEqual(saved.at(-1), { path: 'schools/s1/gradeSheetScans/p1/f.jpg', size: 5, contentType: 'image/jpeg' });
    assert.equal((await upload('schools/s1/gradeSheetScans/autre/f.jpg', 'prof')).status, 403);
    assert.equal((await upload('schools/s1/gradeSheetScans/p1/f.jpg', null)).status, 401);
    assert.equal((await upload('schools/s1/gradeSheetScans/p1/f.pdf', 'prof', 'application/pdf')).status, 403);

    const url = await fetch(`${base}/files/url?path=schools/s1/bulletins/t1/e1.pdf`, { headers: { Authorization: 'Bearer admin' } });
    assert.equal(url.status, 200);
    assert.match((await url.json()).url, /^https:\/\/files\.example\/schools\/s1\/bulletins/);
    const denied = await fetch(`${base}/files/url?path=schools/s1/bulletins/t1/e1.pdf`, { headers: { Authorization: 'Bearer prof' } });
    assert.equal(denied.status, 403);
  }));

test('fonctions HTTP : appelées avec le corps brut', () =>
  withServer(async (base) => {
    const res = await post(`${base}/http/ping`, { a: 1 });
    assert.deepEqual(await res.json(), { method: 'POST', rawBodyLength: 7 });
    assert.equal((await fetch(`${base}/http/inconnue`)).status, 404);
  }));

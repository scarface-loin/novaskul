const test = require('node:test');
const assert = require('node:assert/strict');

const {
  RATE_LIMIT_PER_HOUR,
  GLOBAL_RATE_LIMIT_PER_HOUR,
  rateLimitKey,
  globalRateLimitKey,
  consumeRateLimit,
} = require('../src/lib/rateLimit');

test('rateLimitKey : une clé par empreinte et par heure UTC', () => {
  assert.equal(rateLimitKey('abc', Date.UTC(2026, 9, 18, 7, 59)), 'lead_abc_2026101807');
  assert.equal(rateLimitKey('abc', Date.UTC(2026, 9, 18, 8, 0)), 'lead_abc_2026101808');
  assert.equal(rateLimitKey('abc', Date.UTC(2026, 0, 2, 3, 4)), 'lead_abc_2026010203');
  assert.equal(rateLimitKey('xyz', Date.UTC(2026, 9, 18, 7, 59)), 'lead_xyz_2026101807');
});

test('globalRateLimitKey : un compteur global par heure UTC', () => {
  assert.equal(globalRateLimitKey(Date.UTC(2026, 9, 18, 7, 59)), 'global_2026101807');
  assert.equal(globalRateLimitKey(Date.UTC(2026, 9, 18, 8, 0)), 'global_2026101808');
  assert.equal(globalRateLimitKey(Date.UTC(2026, 0, 2, 3, 4)), 'global_2026010203');
});

test('limites : 5 demandes par heure et par IP, 60 par heure au total', () => {
  assert.equal(RATE_LIMIT_PER_HOUR, 5);
  assert.equal(GLOBAL_RATE_LIMIT_PER_HOUR, 60);
});

// Faux Firestore en mémoire : juste ce qu'utilise consumeRateLimit (collection/doc, transaction
// avec get/set en merge).
function makeFakeDb(initial = {}) {
  const store = new Map(Object.entries(initial));
  const writes = [];
  const db = {
    store,
    writes,
    collection: (name) => ({ doc: (id) => ({ path: `${name}/${id}` }) }),
    runTransaction: async (fn) =>
      fn({
        get: async (ref) => {
          const data = store.get(ref.path);
          return { exists: data !== undefined, data: () => data };
        },
        set: (ref, data, options) => {
          writes.push({ path: ref.path, data, options });
          store.set(ref.path, { ...(store.get(ref.path) ?? {}), ...data });
        },
      }),
  };
  return db;
}

test('consumeRateLimit : accepte 5 appels puis refuse le 6e', async () => {
  const db = makeFakeDb();
  const nowMs = Date.UTC(2026, 9, 18, 7, 30);
  const key = rateLimitKey('abc', nowMs);

  for (let i = 1; i <= RATE_LIMIT_PER_HOUR; i += 1) {
    assert.equal(await consumeRateLimit(db, key, nowMs), true, `appel ${i}`);
    assert.equal(db.store.get(`rateLimits/${key}`).count, i);
  }
  assert.equal(await consumeRateLimit(db, key, nowMs), false);
  assert.equal(db.store.get(`rateLimits/${key}`).count, RATE_LIMIT_PER_HOUR);
});

test('consumeRateLimit : les clés (empreintes ou heures) sont indépendantes', async () => {
  const nowMs = Date.UTC(2026, 9, 18, 7, 59);
  const db = makeFakeDb({ [`rateLimits/${rateLimitKey('abc', nowMs)}`]: { count: RATE_LIMIT_PER_HOUR } });

  assert.equal(await consumeRateLimit(db, rateLimitKey('abc', nowMs), nowMs), false);
  assert.equal(await consumeRateLimit(db, rateLimitKey('other', nowMs), nowMs), true);
  const nextHour = Date.UTC(2026, 9, 18, 8, 0);
  assert.equal(await consumeRateLimit(db, rateLimitKey('abc', nextHour), nextHour), true);
});

test("consumeRateLimit : écrit en merge une expiration (TTL) à +2 h", async () => {
  const db = makeFakeDb();
  const nowMs = Date.UTC(2026, 9, 18, 7, 30);
  const key = rateLimitKey('abc', nowMs);

  await consumeRateLimit(db, key, nowMs);

  assert.equal(db.writes.length, 1);
  const [{ path, data, options }] = db.writes;
  assert.equal(path, `rateLimits/${key}`);
  assert.deepEqual(options, { merge: true });
  assert.equal(data.count, 1);
  // Le SDK Admin convertit une `Date` en Timestamp Firestore.
  assert.ok(data.expiresAt instanceof Date);
  assert.equal(data.expiresAt.getTime(), nowMs + 2 * 60 * 60 * 1000);
});

test('consumeRateLimit : limite personnalisée (plafond global de 60)', async () => {
  const nowMs = Date.UTC(2026, 9, 18, 7, 30);
  const key = globalRateLimitKey(nowMs);
  const db = makeFakeDb({ [`rateLimits/${key}`]: { count: GLOBAL_RATE_LIMIT_PER_HOUR - 1 } });

  assert.equal(await consumeRateLimit(db, key, nowMs, GLOBAL_RATE_LIMIT_PER_HOUR), true);
  assert.equal(db.store.get(`rateLimits/${key}`).count, GLOBAL_RATE_LIMIT_PER_HOUR);
  assert.equal(await consumeRateLimit(db, key, nowMs, GLOBAL_RATE_LIMIT_PER_HOUR), false);
  // Sans limite explicite, la limite par défaut (5) s'applique toujours.
  assert.equal(await consumeRateLimit(db, key, nowMs), false);
});

test('consumeRateLimit : un refus n\'écrit rien', async () => {
  const nowMs = Date.UTC(2026, 9, 18, 7, 30);
  const key = rateLimitKey('abc', nowMs);
  const db = makeFakeDb({ [`rateLimits/${key}`]: { count: RATE_LIMIT_PER_HOUR } });

  assert.equal(await consumeRateLimit(db, key, nowMs), false);
  assert.equal(db.writes.length, 0);
});

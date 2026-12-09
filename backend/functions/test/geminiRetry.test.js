const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyGeminiError, runWithFallback, AI_BUSY_MESSAGE, AI_KEY_MESSAGE } = require('../src/lib/geminiRetry');

const apiError = (status, message = '') => Object.assign(new Error(message), { status });
const noSleep = async () => {};

test('503 et 429 : on réessaie ; 404 : on passe au modèle suivant ; 401/403 : clé', () => {
  assert.equal(classifyGeminiError(apiError(503)), 'retry');
  assert.equal(classifyGeminiError(apiError(429)), 'retry');
  assert.equal(classifyGeminiError(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}')), 'retry');
  assert.equal(classifyGeminiError(apiError(404)), 'next-model');
  assert.equal(classifyGeminiError(apiError(403)), 'auth');
  assert.equal(classifyGeminiError(new Error('API key not valid')), 'auth');
  assert.equal(classifyGeminiError(apiError(400)), 'fatal');
});

test('premier modèle surchargé : on passe tout de suite au suivant', async () => {
  const calls = [];
  const out = await runWithFallback(['m1', 'm2'], async (model) => {
    calls.push(model);
    if (model === 'm1') throw apiError(503);
    return 'ok-m2';
  }, { sleep: noSleep });
  assert.equal(out, 'ok-m2');
  assert.deepEqual(calls, ['m1', 'm2']);
});

test('tous surchargés au premier tour : un second tour après une pause', async () => {
  const calls = [];
  let n = 0;
  const out = await runWithFallback(['m1', 'm2'], async (model) => {
    calls.push(model);
    if (n++ < 2) throw apiError(503);
    return 'ok';
  }, { sleep: noSleep });
  assert.equal(out, 'ok');
  assert.deepEqual(calls, ['m1', 'm2', 'm1']);
});

test('tous les modèles surchargés : message clair « réessayez »', async () => {
  await assert.rejects(
    runWithFallback(['m1', 'm2'], async () => { throw apiError(503); }, { sleep: noSleep }),
    (err) => err.code === 'unavailable' && err.message === AI_BUSY_MESSAGE
  );
});

test("temps écoulé : on s'arrête avant que l'application n'abandonne", async () => {
  let clock = 0;
  const calls = [];
  await assert.rejects(
    runWithFallback(['m1', 'm2', 'm3'], async (model) => {
      calls.push(model);
      clock += 30000;
      throw apiError(503);
    }, { sleep: noSleep, now: () => clock, deadlineMs: 50000 }),
    (err) => err.code === 'unavailable' && err.message === AI_BUSY_MESSAGE
  );
  assert.deepEqual(calls, ['m1', 'm2']);
});

test('clé refusée : arrêt immédiat avec un message qui nomme la clé', async () => {
  let count = 0;
  await assert.rejects(
    runWithFallback(['m1', 'm2'], async () => { count++; throw apiError(403, 'API key not valid'); }, { sleep: noSleep }),
    (err) => err.code === 'failed-precondition' && err.message === AI_KEY_MESSAGE
  );
  assert.equal(count, 1);
});

test('requête invalide : pas de réessai, erreur interne', async () => {
  let count = 0;
  await assert.rejects(
    runWithFallback(['m1', 'm2'], async () => { count++; throw apiError(400, 'bad'); }, { sleep: noSleep }),
    (err) => err.code === 'internal'
  );
  assert.equal(count, 1);
});

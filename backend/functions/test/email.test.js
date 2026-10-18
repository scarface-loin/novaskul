const test = require('node:test');
const assert = require('node:assert/strict');

const { sendEmail } = require('../src/services/email');

const MESSAGE = {
  apiKey: 're_test_key',
  from: 'Novaskul <onboarding@resend.dev>',
  to: 'owner@example.com',
  subject: 'Nouvelle demande de démo — École (Ville)',
  html: '<p>Bonjour</p>',
  text: 'Bonjour',
  idempotencyKey: 'lead-L1',
};

// Remplace `fetch` global pour la durée d'un test et enregistre les appels.
async function withFetch(impl, fn) {
  const original = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    return impl(url, init);
  };
  try {
    await fn(calls);
  } finally {
    global.fetch = original;
  }
}

const jsonResponse = (status, body) => new Response(JSON.stringify(body), { status });

test('sendEmail : POST Resend avec les en-têtes et le corps attendus', async () => {
  await withFetch(
    () => jsonResponse(200, { id: 'email_123' }),
    async (calls) => {
      const result = await sendEmail(MESSAGE);

      assert.deepEqual(result, { id: 'email_123' });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, 'https://api.resend.com/emails');
      assert.equal(calls[0].init.method, 'POST');
      assert.equal(calls[0].init.headers.Authorization, 'Bearer re_test_key');
      assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
      assert.equal(calls[0].init.headers['Idempotency-Key'], 'lead-L1');
      assert.deepEqual(JSON.parse(calls[0].init.body), {
        from: MESSAGE.from,
        to: MESSAGE.to,
        subject: MESSAGE.subject,
        html: MESSAGE.html,
        text: MESSAGE.text,
      });
    },
  );
});

test('sendEmail : réponse non 2xx → Error resend_<statut> avec le texte tronqué à 200', async () => {
  await withFetch(
    () => new Response('x'.repeat(500), { status: 422 }),
    async () => {
      await assert.rejects(sendEmail(MESSAGE), (err) => {
        assert.equal(err.message, `resend_422: ${'x'.repeat(200)}`);
        return true;
      });
    },
  );
});

test('sendEmail : une erreur réseau remonte', async () => {
  await withFetch(
    () => Promise.reject(new Error('network down')),
    async () => {
      await assert.rejects(sendEmail(MESSAGE), /network down/);
    },
  );
});

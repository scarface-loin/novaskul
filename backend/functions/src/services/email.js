// Envoi d'e-mails transactionnels via l'API REST Resend (https://resend.com/docs/api-reference).
// Aucun SDK : `fetch` global (Node 22). La clé d'API est passée en argument par l'appelant
// (qui la lit depuis Secret Manager), jamais lue ici.
const RESEND_URL = 'https://api.resend.com/emails';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ERROR_TEXT = 200;

// `idempotencyKey` : Resend ne crée qu'un seul e-mail pour une même clé (renvois sans doublon).
// → { id } de l'e-mail créé ; lève `Error('resend_<statut>: <début de la réponse>')` si Resend
// répond autre chose que 2xx, ou l'erreur réseau / de délai d'attente telle quelle.
async function sendEmail({ apiKey, from, to, subject, html, text, idempotencyKey }) {
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ from, to, subject, html, text }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`resend_${response.status}: ${detail.slice(0, MAX_ERROR_TEXT)}`);
  }

  const { id } = await response.json();
  return { id };
}

module.exports = { sendEmail };

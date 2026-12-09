const { HttpsError } = require('firebase-functions/v2/https');

// Gemini répond parfois 503 « high demand » ou 429 : c'est passager, on réessaie puis on bascule
// sur un modèle de secours plutôt que d'afficher l'erreur brute de Google à l'établissement.
const AI_BUSY_MESSAGE =
  'La lecture automatique est très sollicitée en ce moment. Réessayez dans quelques minutes.';
const AI_KEY_MESSAGE =
  "La clé d'accès à la lecture automatique (Gemini) est refusée. Contactez le support Novaskul.";

function statusOf(err) {
  if (typeof err?.status === 'number') return err.status;
  const m = /"code"\s*:\s*(\d{3})/.exec(err?.message || '');
  return m ? Number(m[1]) : null;
}

function classifyGeminiError(err) {
  const status = statusOf(err);
  const message = err?.message || '';
  if (status === 401 || status === 403 || /api key/i.test(message)) return 'auth';
  if (status === 404) return 'next-model';
  if (status === 429 || status === 500 || status === 503 || status === 504) return 'retry';
  if (/UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand/i.test(message)) return 'retry';
  return 'fatal';
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Chaque modèle est essayé une fois par tour, dans l'ordre ; un modèle surchargé laisse aussitôt
// la place au suivant. Après une pause, un second tour. deadlineMs garde la réponse sous le délai
// de 70 s de l'application (httpsCallable), téléversement compris.
async function runWithFallback(
  models,
  call,
  { rounds = 2, sleep = defaultSleep, pauseMs = 2000, deadlineMs = 50000, now = Date.now } = {}
) {
  const start = now();
  for (let round = 1; round <= rounds; round++) {
    for (const model of models) {
      if (now() - start >= deadlineMs) throw new HttpsError('unavailable', AI_BUSY_MESSAGE);
      try {
        return await call(model);
      } catch (err) {
        const kind = classifyGeminiError(err);
        if (kind === 'auth') throw new HttpsError('failed-precondition', AI_KEY_MESSAGE);
        if (kind === 'fatal') throw new HttpsError('internal', `Échec de l'extraction IA : ${err.message}`);
      }
    }
    if (round < rounds) await sleep(pauseMs);
  }
  throw new HttpsError('unavailable', AI_BUSY_MESSAGE);
}

module.exports = { classifyGeminiError, runWithFallback, AI_BUSY_MESSAGE, AI_KEY_MESSAGE };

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

async function runWithFallback(models, call, { attempts = 3, sleep = defaultSleep, baseDelayMs = 1500 } = {}) {
  for (const model of models) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        return await call(model);
      } catch (err) {
        const kind = classifyGeminiError(err);
        if (kind === 'auth') throw new HttpsError('failed-precondition', AI_KEY_MESSAGE);
        if (kind === 'fatal') throw new HttpsError('internal', `Échec de l'extraction IA : ${err.message}`);
        if (kind === 'next-model') break;
        if (attempt < attempts) await sleep(baseDelayMs * 2 ** (attempt - 1));
      }
    }
  }
  throw new HttpsError('unavailable', AI_BUSY_MESSAGE);
}

module.exports = { classifyGeminiError, runWithFallback, AI_BUSY_MESSAGE, AI_KEY_MESSAGE };

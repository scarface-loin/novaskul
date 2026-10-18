// Limite de débit des demandes de démo (spec §7.2) : 5 demandes par heure et par empreinte d'IP.
//
// Module sans dépendance Firebase au chargement : `db` est injecté, ce qui permet de le tester
// avec `node --test` sans `npm install` (faux Firestore en mémoire).

const RATE_LIMIT_PER_HOUR = 5;
// Durée de vie d'un compteur : 1 h de fenêtre + 1 h de marge. La politique TTL Firestore sur
// `expiresAt` supprime ensuite le document automatiquement.
const COUNTER_TTL_MS = 2 * 60 * 60 * 1000;

// Clé du compteur : `lead_{empreinte}_{AAAAMMJJHH}`, heure UTC (un compteur par heure civile).
function rateLimitKey(ipHash, nowMs) {
  const hour = new Date(nowMs).toISOString().slice(0, 13).replace(/\D/g, '');
  return `lead_${ipHash}_${hour}`;
}

// Consomme une demande sur le compteur `key`, dans une transaction (deux requêtes simultanées
// ne peuvent pas dépasser la limite). Renvoie `false` si la limite est déjà atteinte (rien
// n'est écrit), `true` sinon.
// `expiresAt` est une `Date` : le SDK Admin la convertit en Timestamp Firestore, type requis
// par la politique TTL.
async function consumeRateLimit(db, key, nowMs) {
  const ref = db.collection('rateLimits').doc(key);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const count = snap.exists ? snap.data().count || 0 : 0;
    if (count >= RATE_LIMIT_PER_HOUR) return false;
    tx.set(ref, { count: count + 1, expiresAt: new Date(nowMs + COUNTER_TTL_MS) }, { merge: true });
    return true;
  });
}

module.exports = { RATE_LIMIT_PER_HOUR, rateLimitKey, consumeRateLimit };

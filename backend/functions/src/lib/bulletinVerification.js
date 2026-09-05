const crypto = require('crypto');
const { defineSecret } = require('firebase-functions/params');

// Signe un jeton compact encodé dans les QR codes imprimés sur les documents générés (bulletins,
// fiches de notes vierges). Le jeton encode juste assez d'identifiants pour retrouver le
// document (schoolId + le reste selon le type de document) et une signature HMAC empêchant la
// falsification d'un jeton sans accès au secret serveur. Pour les bulletins, la fonction
// publique `verifyBulletin` revérifie toujours l'état réel du bulletin en base plutôt que de
// faire confiance au seul contenu du jeton. Le nom `BULLETIN_SIGNING_SECRET` est resté tel quel
// (secret déjà déployé) même si son usage a été étendu aux fiches de notes.
const BULLETIN_SIGNING_SECRET = defineSecret('BULLETIN_SIGNING_SECRET');

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function sign(payload) {
  const encoded = base64url(JSON.stringify(payload));
  const hmac = crypto.createHmac('sha256', BULLETIN_SIGNING_SECRET.value()).update(encoded).digest('base64url').slice(0, 16);
  return `${encoded}.${hmac}`;
}

function verify(token) {
  if (typeof token !== 'string' || !token.includes('.')) return { valid: false };
  const [encoded, hmac] = token.split('.');
  const expected = crypto.createHmac('sha256', BULLETIN_SIGNING_SECRET.value()).update(encoded).digest('base64url').slice(0, 16);
  const hmacBuf = Buffer.from(hmac || '');
  const expectedBuf = Buffer.from(expected);
  if (hmacBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(hmacBuf, expectedBuf)) {
    return { valid: false };
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

module.exports = { sign, verify, BULLETIN_SIGNING_SECRET };

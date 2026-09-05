const { onRequest } = require('firebase-functions/v2/https');
const { db } = require('../../config/admin');
const { REGION } = require('../../config/constants');
const { verify, BULLETIN_SIGNING_SECRET } = require('../../lib/bulletinVerification');
const { escapeHtml } = require('../../lib/htmlEscape');

// Endpoint PUBLIC (pas d'authentification - accessible en scannant le QR imprimé sur le
// bulletin) qui confirme l'authenticité d'un bulletin CONFIRMÉ. N'affiche que les informations
// déjà visibles sur le document papier lui-même (nom, matricule, moyenne, rang) - aucune donnée
// supplémentaire (coordonnées, adresse...) n'est exposée.
function renderPage({ ok, details }) {
  return `<!DOCTYPE html>
  <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Vérification de bulletin</title>
  <style>
    body { font-family: Arial, sans-serif; background:#f2f2f2; margin:0; padding:24px; display:flex; justify-content:center; }
    .card { background:#fff; border-radius:10px; padding:24px; max-width:420px; width:100%; box-shadow:0 2px 10px rgba(0,0,0,0.12); text-align:center; }
    .status { display:inline-block; padding:8px 18px; border-radius:999px; color:#fff; font-weight:bold; font-size:14px; background:${ok ? '#27ae60' : '#c0392b'}; }
    table { width:100%; text-align:left; margin-top:16px; border-collapse:collapse; }
    td { padding:6px 4px; font-size:14px; border-bottom:1px solid #eee; }
    td.label { color:#666; width:50%; }
  </style></head>
  <body><div class="card">
    <div class="status">${ok ? 'DOCUMENT AUTHENTIQUE ✓' : 'DOCUMENT NON AUTHENTIFIÉ'}</div>
    ${details || ''}
  </div></body></html>`;
}

exports.verifyBulletin = onRequest({ region: REGION, secrets: [BULLETIN_SIGNING_SECRET] }, async (req, res) => {
  const token = req.query.t;
  const { valid, payload } = verify(typeof token === 'string' ? token : '');

  if (!valid) {
    res.status(200).send(renderPage({ ok: false }));
    return;
  }

  const [bulletinSnap, studentSnap, schoolSnap] = await Promise.all([
    db.doc(`schools/${payload.s}/bulletins/${payload.b}`).get(),
    db.doc(`schools/${payload.s}/students/${payload.st}`).get(),
    db.doc(`schools/${payload.s}`).get(),
  ]);

  if (!bulletinSnap.exists || bulletinSnap.data().status !== 'confirme' || !studentSnap.exists || !schoolSnap.exists) {
    res.status(200).send(renderPage({ ok: false }));
    return;
  }

  const bulletin = bulletinSnap.data();
  const student = studentSnap.data();
  const school = schoolSnap.data();

  const details = `
    <table>
      <tr><td class="label">Établissement</td><td>${escapeHtml(school.name)}</td></tr>
      <tr><td class="label">Élève</td><td>${escapeHtml(student.nom)} ${escapeHtml(student.prenom)}</td></tr>
      <tr><td class="label">Matricule</td><td>${escapeHtml(student.matricule)}</td></tr>
      <tr><td class="label">Moyenne générale</td><td>${bulletin.computedResults?.moyenneGenerale != null ? bulletin.computedResults.moyenneGenerale.toFixed(2) : '-'} / 20</td></tr>
      <tr><td class="label">Rang</td><td>${bulletin.computedResults?.rang ?? '-'}</td></tr>
    </table>
  `;

  res.status(200).send(renderPage({ ok: true, details }));
});

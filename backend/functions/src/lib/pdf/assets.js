const QRCode = require('qrcode');
const { storage } = require('../../config/admin');

// Encapsule fichiers Storage / QR codes en data URI pour être embarqués directement dans le
// HTML rendu par Puppeteer - plus fiable qu'un <img src> réseau pendant la génération PDF
// (pas de dépendance à une URL publique ni à la latence réseau au moment du rendu).

function extensionToMime(path) {
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'webp') return 'image/webp';
  return 'application/octet-stream';
}

// Retourne null si le logo n'est pas configuré ou introuvable, plutôt que d'échouer toute la
// génération du bulletin pour un établissement qui n'a pas encore fourni de logo.
// Logo de l'établissement : `logoDataUri` (image enregistrée dans la fiche Firestore, sans
// stockage de fichiers) en priorité, sinon le fichier `logoStoragePath`.
async function schoolLogoDataUri(school) {
  if (typeof school?.logoDataUri === 'string' && school.logoDataUri.startsWith('data:image/')) return school.logoDataUri;
  return fetchLogoDataUri(school?.logoStoragePath);
}

async function fetchLogoDataUri(storagePath) {
  if (!storagePath) return null;
  try {
    const [buffer] = await storage.bucket().file(storagePath).download();
    return `data:${extensionToMime(storagePath)};base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

async function buildQrDataUri(content) {
  return QRCode.toDataURL(content, { margin: 1, width: 180, errorCorrectionLevel: 'M' });
}

// Pour embarquer un QR dans un PDF généré par pdf-lib (fiches de notes) plutôt que dans du HTML
// rendu par Puppeteer (bulletins/reçus) - pdf-lib.embedPng() attend des octets PNG bruts, pas
// une data URI.
async function buildQrPngBuffer(content) {
  return QRCode.toBuffer(content, { type: 'png', margin: 1, width: 180, errorCorrectionLevel: 'M' });
}

module.exports = { fetchLogoDataUri, schoolLogoDataUri, buildQrDataUri, buildQrPngBuffer };

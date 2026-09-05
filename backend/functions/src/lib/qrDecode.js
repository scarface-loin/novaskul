// Redimensionne les très grandes photos (typiquement 3000-4000px de large pour une photo de
// téléphone) avant de chercher un QR - jsQR reste fiable à cette résolution et c'est
// nettement plus rapide qu'à pleine résolution.
const MAX_DIMENSION = 1200;

// Retourne le contenu texte du premier QR trouvé dans l'image, ou null s'il n'y en a pas
// (ou si l'image est illisible) - ne doit jamais faire échouer l'appelant, un QR absent ou
// introuvable est un cas normal (photo mal cadrée, ancienne fiche sans QR...).
//
// jimp/jsqr sont requis PARESSEUSEMENT (pas en haut du fichier) : jimp met environ 5s à charger
// (mesuré), ce qui alourdirait le démarrage à froid de toutes les Cloud Functions si importé au
// niveau module (index.js importe tous les modules de façon "eager") et peut même faire échouer
// le déploiement (la CLI abandonne l'analyse du code après 10s) - voir CHANGELOG-BACKEND.md.
async function decodeQrFromImage(buffer) {
  try {
    const { Jimp } = require('jimp');
    const jsQR = require('jsqr');
    let image = await Jimp.read(buffer);
    const { width, height } = image.bitmap;
    if (Math.max(width, height) > MAX_DIMENSION) {
      const scale = MAX_DIMENSION / Math.max(width, height);
      image = image.resize({ w: Math.round(width * scale) });
    }
    const { data, width: w, height: h } = image.bitmap;
    const result = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), w, h);
    return result ? result.data : null;
  } catch {
    return null;
  }
}

module.exports = { decodeQrFromImage };

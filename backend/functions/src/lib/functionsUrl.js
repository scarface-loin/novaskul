const { REGION } = require('../config/constants');

// Pour une fonction HTTPS 2nd Gen déployée avec la CLI Firebase, l'alias stable
// https://{region}-{projectId}.cloudfunctions.net/{functionName} reste disponible en plus de
// l'URL Cloud Run sous-jacente (qui contient un hash imprévisible) - on peut donc construire
// l'URL de vérification à partir du projet courant sans configuration supplémentaire.
// `GCLOUD_PROJECT` est renseigné automatiquement par l'environnement d'exécution des Cloud
// Functions ; le repli ne sert qu'aux tests locaux hors émulateur/déploiement.
function verifyBulletinUrl(token) {
  const projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || 'nova-aura';
  return `https://${REGION}-${projectId}.cloudfunctions.net/verifyBulletin?t=${encodeURIComponent(token)}`;
}

module.exports = { verifyBulletinUrl };

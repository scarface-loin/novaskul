// Adresse IP du client pour la limite de débit de `submitDemoRequest`.
//
// Module pur (aucune dépendance). `req` n'a besoin que de `headers` (clés en minuscules, comme
// Express) et de `ip`.
//
// On retient la DERNIÈRE entrée non vide de `X-Forwarded-For`, jamais la première : le frontal
// Google ajoute l'adresse de la connexion qu'il reçoit à la FIN de la liste, alors que tout ce
// qui la précède est ce que le client a envoyé et qu'il peut falsifier à volonté. Avec la
// première entrée (ce que renvoie aussi `req.ip` quand Express fait confiance au proxy), un
// script qui change l'en-tête à chaque requête obtiendrait un nouveau compteur à chaque fois
// et ne serait jamais limité.
// À CONFIRMER une fois sur la fonction déployée (envoyer une requête avec un en-tête
// `X-Forwarded-For` falsifié et vérifier que l'empreinte stockée ne change pas) : la
// procédure est consignée dans site/README.md (section 5).
//
// Repli : sans en-tête exploitable, `req.ip` ; à défaut, 'unknown'.
function clientIp(req) {
  const header = req.headers?.['x-forwarded-for'];
  if (typeof header === 'string') {
    const entries = header
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (entries.length > 0) return entries[entries.length - 1];
  }
  return req.ip || 'unknown';
}

module.exports = { clientIp };

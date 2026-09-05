// Les callable functions sérialisent leur valeur de retour en JSON simple : un Timestamp
// Admin SDK y traverserait tel quel comme {_seconds, _nanoseconds}, peu exploitable côté
// frontend. On le convertit systématiquement en chaîne ISO 8601 avant de le renvoyer.
function tsToIso(ts) {
  if (!ts || typeof ts.toDate !== 'function') return null;
  return ts.toDate().toISOString();
}

module.exports = { tsToIso };

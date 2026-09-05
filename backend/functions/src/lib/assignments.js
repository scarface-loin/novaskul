// Dérive la liste dédupliquée des classId à partir des assignations {classId, subjectId}
// d'un enseignant. Stockée en plus du tableau complet sur /teachers/{teacherId} car le
// langage des règles de sécurité Firestore ne permet pas de filtrer un tableau de maps par
// une lambda arbitraire (pas de `.filter(a => ...)`) - seule l'opération `in` sur un tableau
// de scalaires y est utilisable (cf. firestore.rules / isAssignedToClass).
function computeAssignedClassIds(assignments) {
  return Array.from(new Set((assignments || []).map((a) => a.classId).filter(Boolean)));
}

module.exports = { computeAssignedClassIds };

const Fuse = require('fuse.js');

// Rapprochement flou entre les noms lus par l'IA sur une fiche de notes scannée et les
// élèves réels de la classe (section 9.2, repris de CENAJES AI GRADING).
// Retourne, pour chaque étudiant de la classe, la meilleure ligne détectée correspondante
// (ou aucune), et la liste des lignes détectées qui ne matchent aucun élève avec confiance.
const MATCH_THRESHOLD = 0.4; // fuse.js: 0 = match parfait, 1 = aucun rapport

function matchGradeRows(students, detectedRows) {
  const fuse = new Fuse(students, {
    keys: ['fullName'],
    includeScore: true,
    threshold: MATCH_THRESHOLD,
  });

  const matched = [];
  const usedStudentIds = new Set();
  const unresolvedRows = [];

  for (const row of detectedRows) {
    const results = fuse.search(row.rawName || '');
    const best = results.find((r) => !usedStudentIds.has(r.item.studentId));
    if (best) {
      usedStudentIds.add(best.item.studentId);
      matched.push({
        studentId: best.item.studentId,
        fullName: best.item.fullName,
        rawName: row.rawName,
        value: row.value,
        matchScore: best.score,
        confidence: 1 - best.score,
      });
    } else {
      unresolvedRows.push(row);
    }
  }

  const studentsWithoutGrade = students.filter((s) => !usedStudentIds.has(s.studentId));

  return { matched, studentsWithoutGrade, unresolvedRows };
}

module.exports = { matchGradeRows };

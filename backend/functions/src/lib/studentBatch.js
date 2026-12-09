const { invalidArgument, failedPrecondition } = require('./errors');
const { MAX_IMPORT_ROWS } = require('./studentImport');

// Contrôles purs de registerStudentsBatch (inscription d'une liste d'élèves) : forme du lot et
// quota. La transaction elle-même est dans modules/students/registerStudentsBatch.js.

function clean(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function validateBatchStudents(students) {
  if (!Array.isArray(students) || students.length === 0) {
    invalidArgument('La liste ne contient aucun élève à inscrire.');
  }
  if (students.length > MAX_IMPORT_ROWS) {
    invalidArgument(`${MAX_IMPORT_ROWS} élèves au maximum par import.`);
  }
  return students.map((row, index) => {
    const nom = clean(row && row.nom);
    const prenom = clean(row && row.prenom);
    if (!nom || !prenom) invalidArgument(`Ligne ${index + 1} : nom et prénom sont requis.`);
    const sexe = row.sexe === 'M' || row.sexe === 'F' ? row.sexe : null;
    const date = clean(row.dateNaissance);
    return {
      nom,
      prenom,
      sexe,
      dateNaissance: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      isRepeater: !!row.isRepeater,
    };
  });
}

function checkBatchQuota(school, count) {
  const remaining = (school.maxStudents || 0) - (school.currentStudentCount || 0);
  if (count > remaining) {
    failedPrecondition(`Il reste ${Math.max(0, remaining)} places, la liste en contient ${count}.`);
  }
}

module.exports = { validateBatchStudents, checkBatchQuota };

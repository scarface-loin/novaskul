// Génère un matricule séquentiel {codeEcole}-{anneeScolaire}-{compteur} de façon atomique
// (section 5.3). Doit être appelé avec un objet `transaction` Firestore déjà ouvert par
// l'appelant, afin que l'incrément du compteur et la création de l'élève soient une seule
// opération atomique (voir registerStudent.js).
function academicYearCode(academicYear) {
  const parts = String(academicYear).match(/\d{4}/g) || [];
  if (parts.length >= 2) {
    return parts[0].slice(-2) + parts[1].slice(-2);
  }
  if (parts.length === 1) {
    return parts[0].slice(-2) + parts[0].slice(-2);
  }
  return 'XXXX';
}

async function nextMatricule(transaction, db, schoolId, schoolCode, academicYear) {
  const counterRef = db.doc(`schools/${schoolId}/counters/matricule`);
  const counterSnap = await transaction.get(counterRef);
  const current = counterSnap.exists ? counterSnap.data().value || 0 : 0;
  const next = current + 1;
  transaction.set(counterRef, { value: next }, { merge: true });
  const seq = String(next).padStart(5, '0');
  return `${schoolCode}-${academicYearCode(academicYear)}-${seq}`;
}

async function nextReceiptNumber(transaction, db, schoolId) {
  const counterRef = db.doc(`schools/${schoolId}/counters/receipt`);
  const counterSnap = await transaction.get(counterRef);
  const current = counterSnap.exists ? counterSnap.data().value || 0 : 0;
  const next = current + 1;
  transaction.set(counterRef, { value: next }, { merge: true });
  return String(next).padStart(6, '0');
}

module.exports = { nextMatricule, nextReceiptNumber, academicYearCode };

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

// Réserve `count` matricules consécutifs : une seule lecture puis une seule écriture du
// compteur, car Firestore interdit une lecture après une écriture dans la même transaction
// (on ne peut donc pas appeler nextMatricule plusieurs fois pour inscrire une liste).
async function nextMatricules(transaction, db, schoolId, schoolCode, academicYear, count) {
  const counterRef = db.doc(`schools/${schoolId}/counters/matricule`);
  const counterSnap = await transaction.get(counterRef);
  const current = counterSnap.exists ? counterSnap.data().value || 0 : 0;
  transaction.set(counterRef, { value: current + count }, { merge: true });
  const yearCode = academicYearCode(academicYear);
  return Array.from({ length: count }, (_, i) =>
    `${schoolCode}-${yearCode}-${String(current + i + 1).padStart(5, '0')}`);
}

async function nextMatricule(transaction, db, schoolId, schoolCode, academicYear) {
  const [matricule] = await nextMatricules(transaction, db, schoolId, schoolCode, academicYear, 1);
  return matricule;
}

async function nextReceiptNumber(transaction, db, schoolId) {
  const counterRef = db.doc(`schools/${schoolId}/counters/receipt`);
  const counterSnap = await transaction.get(counterRef);
  const current = counterSnap.exists ? counterSnap.data().value || 0 : 0;
  const next = current + 1;
  transaction.set(counterRef, { value: next }, { merge: true });
  return String(next).padStart(6, '0');
}

module.exports = { nextMatricule, nextMatricules, nextReceiptNumber, academicYearCode };

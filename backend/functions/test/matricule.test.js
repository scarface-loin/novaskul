const test = require('node:test');
const assert = require('node:assert/strict');
const { nextMatricule, nextMatricules } = require('../src/lib/matricule');

function fakeTx(counterValue) {
  const sets = [];
  const transaction = {
    get: async () => (counterValue === undefined
      ? { exists: false, data: () => undefined }
      : { exists: true, data: () => ({ value: counterValue }) }),
    set: (ref, data, options) => sets.push({ path: ref.path, data, options }),
  };
  const db = { doc: (path) => ({ path }) };
  return { transaction, db, sets };
}

test('nextMatricules réserve N matricules consécutifs en une seule écriture du compteur', async () => {
  const { transaction, db, sets } = fakeTx(41);
  const result = await nextMatricules(transaction, db, 's1', 'LBA', '2026-2027', 3);
  assert.deepEqual(result, ['LBA-2627-00042', 'LBA-2627-00043', 'LBA-2627-00044']);
  assert.equal(sets.length, 1);
  assert.equal(sets[0].path, 'schools/s1/counters/matricule');
  assert.deepEqual(sets[0].data, { value: 44 });
});

test('nextMatricules part de 1 quand le compteur est absent', async () => {
  const { transaction, db } = fakeTx(undefined);
  const result = await nextMatricules(transaction, db, 's1', 'LBA', '2026-2027', 2);
  assert.deepEqual(result, ['LBA-2627-00001', 'LBA-2627-00002']);
});

test('nextMatricule renvoie un seul matricule et avance le compteur de 1', async () => {
  const { transaction, db, sets } = fakeTx(41);
  const result = await nextMatricule(transaction, db, 's1', 'LBA', '2026-2027');
  assert.equal(result, 'LBA-2627-00042');
  assert.deepEqual(sets[0].data, { value: 42 });
});

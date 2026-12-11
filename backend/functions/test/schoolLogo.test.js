const test = require('node:test');
const assert = require('node:assert/strict');
const { schoolLogoDataUri } = require('../src/lib/pdf/assets');

test("logo de l'école lu depuis la fiche Firestore, sans stockage de fichiers", async () => {
  assert.equal(await schoolLogoDataUri({ logoDataUri: 'data:image/png;base64,AAAA' }), 'data:image/png;base64,AAAA');
  assert.equal(await schoolLogoDataUri({ logoDataUri: 'javascript:alert(1)' }), null);
  assert.equal(await schoolLogoDataUri({}), null);
});

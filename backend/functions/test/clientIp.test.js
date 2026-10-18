const test = require('node:test');
const assert = require('node:assert/strict');

const { clientIp } = require('../src/lib/clientIp');

test('clientIp : dernière entrée de X-Forwarded-For (celle ajoutée par le frontal Google)', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }, ip: '1.2.3.4' }), '5.6.7.8');
});

test('clientIp : des entrées usurpées par le client en tête ne changent pas le résultat', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '9.9.9.9, 1.1.1.1, 5.6.7.8' }, ip: '9.9.9.9' }), '5.6.7.8');
  // Un client qui change l'en-tête à chaque requête garde la même clé tant que le frontal
  // ajoute la même IP en dernier.
  const a = clientIp({ headers: { 'x-forwarded-for': `${Math.random()}, 5.6.7.8` } });
  const b = clientIp({ headers: { 'x-forwarded-for': `${Math.random()}, 5.6.7.8` } });
  assert.equal(a, b);
});

test('clientIp : espaces autour de la valeur retirés', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': ' 5.6.7.8 ' }, ip: '10.0.0.1' }), '5.6.7.8');
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4 ,  5.6.7.8  ' } }), '5.6.7.8');
});

test('clientIp : une seule entrée', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '5.6.7.8' } }), '5.6.7.8');
});

test('clientIp : sans en-tête, repli sur req.ip', () => {
  assert.equal(clientIp({ headers: {}, ip: '10.0.0.1' }), '10.0.0.1');
  assert.equal(clientIp({ ip: '10.0.0.1' }), '10.0.0.1');
});

test("clientIp : en-tête vide ou fait uniquement d'entrées vides → repli sur req.ip", () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': ', ,' }, ip: '10.0.0.1' }), '10.0.0.1');
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '' }, ip: '10.0.0.1' }), '10.0.0.1');
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '   ' }, ip: '10.0.0.1' }), '10.0.0.1');
});

test('clientIp : une entrée vide en fin de liste est ignorée (dernière entrée non vide)', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8, ' } }), '5.6.7.8');
});

test("clientIp : ni en-tête ni IP → 'unknown'", () => {
  assert.equal(clientIp({ headers: {} }), 'unknown');
  assert.equal(clientIp({}), 'unknown');
  assert.equal(clientIp({ headers: { 'x-forwarded-for': ',' }, ip: '' }), 'unknown');
});

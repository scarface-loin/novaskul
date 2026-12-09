const test = require('node:test');
const assert = require('node:assert/strict');
const { handleSignup, SIGNUP_PER_IP_PER_HOUR } = require('../src/lib/signupHandler');

const data = {
  schoolName: 'École publique de Bastos',
  type: 'primaire',
  city: 'Yaoundé',
  adminName: 'Awa Mbarga',
  phone: '699123456',
  email: 'direction@bastos.cm',
  password: 'motdepasse',
  consent: true,
  elapsedMs: 8000,
  sections: ['francophone', 'anglophone'],
};

function fakeDeps(overrides = {}) {
  const state = { users: new Map(), schools: new Map(), claims: new Map(), counters: new Map(), notified: [], deleted: [] };
  const deps = {
    now: () => Date.UTC(2026, 9, 20, 10),
    hashIp: (ip) => `h-${ip}`,
    consumeRateLimit: async (key, now, limit) => {
      const n = state.counters.get(key) ?? 0;
      if (n >= limit) return false;
      state.counters.set(key, n + 1);
      return true;
    },
    createUser: async ({ email }) => {
      if ([...state.users.values()].includes(email)) {
        const err = new Error('exists');
        err.code = 'auth/email-already-exists';
        throw err;
      }
      const uid = `u${state.users.size + 1}`;
      state.users.set(uid, email);
      return { uid };
    },
    deleteUser: async (uid) => {
      state.deleted.push(uid);
      state.users.delete(uid);
    },
    setClaims: async (uid, claims) => state.claims.set(uid, claims),
    newSchoolId: () => `school${state.schools.size + 1}`,
    createSchool: async (id, doc) => state.schools.set(id, doc),
    notify: async (school) => state.notified.push(school.schoolId),
    log: () => {},
    ...overrides,
  };
  return { deps, state };
}

test('inscription : compte admin, établissement Découverte à 50 élèves, notification', async () => {
  const { deps, state } = fakeDeps();
  const result = await handleSignup({ data, auth: undefined, ip: '1.2.3.4' }, deps);
  assert.deepEqual(result, { schoolId: 'school1', email: 'direction@bastos.cm' });
  assert.deepEqual(state.claims.get('u1'), { role: 'admin_ecole', schoolId: 'school1' });
  const school = state.schools.get('school1');
  assert.equal(school.maxStudents, 50);
  assert.equal(school.code, 'EPB');
  assert.equal(school.academicYear, '2026-2027');
  assert.equal(school.status, 'active');
  assert.deepEqual(school.plan, { tierId: 'decouverte' });
  assert.equal(school.phone, '+237699123456');
  assert.deepEqual(school.sections, ['francophone', 'anglophone']);
  assert.equal('enseignements' in school, false);
  assert.deepEqual(state.notified, ['school1']);
});

test('e-mail déjà utilisé : already-exists, rien de créé', async () => {
  const { deps, state } = fakeDeps();
  await handleSignup({ data, ip: '1.1.1.1' }, deps);
  await assert.rejects(handleSignup({ data, ip: '2.2.2.2' }, deps), (err) => err.code === 'already-exists' && err.details.fields.email === 'exists');
  assert.equal(state.schools.size, 1);
});

test('champs invalides et robot : invalid-argument, aucun compteur consommé', async () => {
  const { deps, state } = fakeDeps();
  await assert.rejects(handleSignup({ data: { ...data, email: 'x' }, ip: 'a' }, deps), (err) => err.code === 'invalid-argument' && err.details.fields.email === 'invalid');
  await assert.rejects(handleSignup({ data: { ...data, website: 'spam' }, ip: 'a' }, deps), (err) => err.code === 'invalid-argument');
  assert.equal(state.counters.size, 0);
});

test('limite par IP', async () => {
  const { deps } = fakeDeps();
  for (let i = 0; i < SIGNUP_PER_IP_PER_HOUR; i++) {
    await handleSignup({ data: { ...data, email: `d${i}@x.cm` }, ip: '9.9.9.9' }, deps);
  }
  await assert.rejects(handleSignup({ data: { ...data, email: 'encore@x.cm' }, ip: '9.9.9.9' }, deps), (err) => err.code === 'resource-exhausted');
  await handleSignup({ data: { ...data, email: 'autre@x.cm' }, ip: '8.8.8.8' }, deps);
});

test('échec à la création de l\'établissement : le compte est supprimé', async () => {
  const { deps, state } = fakeDeps({ createSchool: async () => { throw new Error('firestore down'); } });
  await assert.rejects(handleSignup({ data, ip: 'a' }, deps), /firestore down/);
  assert.deepEqual(state.deleted, ['u1']);
  assert.equal(state.users.size, 0);
});

test('notification en échec : l\'inscription réussit quand même', async () => {
  const { deps, state } = fakeDeps({ notify: async () => { throw new Error('resend down'); } });
  const r = await handleSignup({ data, ip: 'a' }, deps);
  assert.equal(r.schoolId, 'school1');
  assert.equal(state.schools.size, 1);
});

test('déjà connecté : refusé', async () => {
  const { deps } = fakeDeps();
  await assert.rejects(handleSignup({ data, auth: { uid: 'x' }, ip: 'a' }, deps), (err) => err.code === 'failed-precondition');
});

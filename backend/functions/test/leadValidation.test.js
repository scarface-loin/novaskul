const test = require('node:test');
const assert = require('node:assert/strict');

const {
  LEAD_ROLES,
  STUDENT_RANGES,
  ESPACES,
  LEAD_STATUSES,
  normalizePhone,
  isSpam,
  validateLead,
  parseUpdateLeadInput,
} = require('../src/lib/leadValidation');

// Horodatage fixe (ms) : le résultat des tests ne dépend pas de l'horloge.
const NOW = Date.UTC(2026, 9, 18, 12, 0, 0);

const valid = () => ({
  requestId: '3f0c8a52-9b1e-4c7d-8a2f-6d5e4c3b2a10',
  fullName: '  Marie   Ngo ',
  role: 'directeur',
  schoolName: "Collège Saint-Joseph d'Ébolowa",
  city: 'Ebolowa',
  schoolType: 'secondaire',
  studentRange: '301-800',
  interests: ['pedagogie', 'pedagogie'],
  phone: '6 99 12 34 56',
  email: '',
  message: '',
  consent: true,
  locale: 'fr',
  sourcePage: '/tarifs',
  quote: { students: 420, espaces: ['pedagogie'], period: 'annee' },
  website: '',
  elapsedMs: 10_000,
});

// Retourne le résultat de validateLead pour une demande valide modifiée par `patch`.
// Une valeur `undefined` dans `patch` simule un champ absent.
const run = (patch = {}) => validateLead({ ...valid(), ...patch }, NOW);

test('constantes exportées', () => {
  assert.deepEqual(LEAD_ROLES, ['fondateur', 'directeur', 'censeur', 'econome', 'autre']);
  assert.deepEqual(STUDENT_RANGES, ['0-50', '51-300', '301-800', '801-2000', '2000+']);
  assert.deepEqual(ESPACES, ['pedagogie', 'finances', 'pilotage']);
  assert.deepEqual(LEAD_STATUSES, ['nouveau', 'contacte', 'demo_planifiee', 'converti', 'perdu']);
});

// ---------------------------------------------------------------------------------------
// normalizePhone — même tableau que la Tâche 12 (vitrine)
// ---------------------------------------------------------------------------------------

for (const [raw, out] of [
  ['6 99 12 34 56', '+237699123456'],
  ['+237 699-12-34-56', '+237699123456'],
  ['00237699123456', '+237699123456'],
  ['237699123456', '+237699123456'],
  ['222 23 45 67', '+237222234567'],
  ['+33 6 12 34 56 78', '+33612345678'],
  ['12345', null],
  ['+237 799123456', null],
  ['', null],
]) {
  test(`normalizePhone ${JSON.stringify(raw)}`, () => assert.equal(normalizePhone(raw), out));
}

for (const [raw, out] of [
  ['(+237) 699.12.34.56', '+237699123456'],
  ['+237 222 23 45 67', '+237222234567'],
  ['00 33 6 12 34 56 78', '+33612345678'],
  ['699 12 34 56', '+237699123456'], // espaces insécables
  ['  699123456  ', '+237699123456'],
  ['+12345678', '+12345678'], // 8 chiffres : minimum international
  ['+123456789012345', '+123456789012345'], // 15 chiffres : maximum international
  ['+1234567', null], // 7 chiffres
  ['+1234567890123456', null], // 16 chiffres
  ['+2376991234567', null], // +237 suivi de trop de chiffres
  ['+23769912345', null], // +237 suivi de trop peu de chiffres
  ['237799123456', null], // 237 + 9 chiffres ne commençant ni par 6 ni par 2
  ['799123456', null], // 9 chiffres commençant par 7
  ['0699123456', null], // 10 chiffres
  ['69912345', null], // 8 chiffres
  ['++237699123456', null],
  ['699+123456', null],
  ['699 12 34 5x', null],
  ['00', null],
  [null, null],
  [undefined, null],
  [699123456, null], // un nombre n'est pas une chaîne
]) {
  test(`normalizePhone (limites) ${JSON.stringify(raw)}`, () => assert.equal(normalizePhone(raw), out));
}

// ---------------------------------------------------------------------------------------
// isSpam
// ---------------------------------------------------------------------------------------

test('isSpam : champ piège rempli', () => {
  assert.equal(isSpam({ ...valid(), website: 'x' }), true);
  assert.equal(isSpam({ ...valid(), website: ' ' }), true);
});

test('isSpam : formulaire envoyé trop vite ou affiché depuis trop longtemps', () => {
  assert.equal(isSpam({ ...valid(), elapsedMs: 1000 }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: 0 }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: -5000 }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: 25 * 3600_000 }), true);
});

test('isSpam : bornes exactes (3 000 ms et 24 h sont acceptés)', () => {
  assert.equal(isSpam({ ...valid(), elapsedMs: 2999 }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: 3000 }), false);
  assert.equal(isSpam({ ...valid(), elapsedMs: 86_400_000 }), false);
  assert.equal(isSpam({ ...valid(), elapsedMs: 86_400_001 }), true);
});

test('isSpam : elapsedMs absent ou qui n\'est pas un nombre', () => {
  assert.equal(isSpam({ ...valid(), elapsedMs: undefined }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: null }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: '5000' }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: NaN }), true);
  assert.equal(isSpam({ ...valid(), elapsedMs: Infinity }), true);
  const { elapsedMs, ...sansDelai } = valid();
  assert.equal(elapsedMs, 10_000);
  assert.equal(isSpam(sansDelai), true);
});

test('isSpam : l\'ancien champ renderedAt n\'est plus pris en compte', () => {
  const { elapsedMs, ...sansDelai } = valid();
  assert.equal(elapsedMs, 10_000);
  assert.equal(isSpam({ ...sansDelai, renderedAt: NOW - 10_000 }), true);
});

test('isSpam : demande légitime', () => {
  assert.equal(isSpam(valid()), false);
  const { website, ...sansPiege } = valid(); // champ piège absent : accepté
  assert.equal(website, '');
  assert.equal(isSpam(sansPiege), false);
});

test('isSpam ne lève jamais d\'exception sur un corps qui n\'est pas un objet', () => {
  for (const body of [null, undefined, 'x', 42, []]) assert.equal(isSpam(body), true);
});

// ---------------------------------------------------------------------------------------
// validateLead — cas nominal
// ---------------------------------------------------------------------------------------

test('validateLead : cas nominal', () => {
  const r = validateLead(valid(), NOW);
  assert.equal(r.ok, true);
  assert.equal(r.lead.requestId, '3f0c8a52-9b1e-4c7d-8a2f-6d5e4c3b2a10');
  assert.equal(r.lead.fullName, 'Marie Ngo');
  assert.equal(r.lead.role, 'directeur');
  assert.equal(r.lead.schoolName, "Collège Saint-Joseph d'Ébolowa"); // accents conservés
  assert.equal(r.lead.city, 'Ebolowa');
  assert.equal(r.lead.schoolType, 'secondaire');
  assert.equal(r.lead.studentRange, '301-800');
  assert.deepEqual(r.lead.interests, ['pedagogie']);
  assert.equal(r.lead.phone, '+237699123456');
  assert.equal(r.lead.email, null);
  assert.equal(r.lead.message, null);
  assert.equal(r.lead.consent, true);
  assert.equal(r.lead.locale, 'fr');
  assert.equal(r.lead.sourcePage, '/tarifs');
  assert.deepEqual(r.lead.quote, { students: 420, espaces: ['pedagogie'], period: 'annee' });
});

test('validateLead : le lead ne contient que les champs attendus (ni website ni elapsedMs)', () => {
  const r = validateLead({ ...valid(), website: '', status: 'converti', ipHash: 'x' }, NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r.lead), [
    'requestId', 'fullName', 'role', 'schoolName', 'city', 'schoolType', 'studentRange',
    'interests', 'phone', 'email', 'message', 'consent', 'locale', 'sourcePage', 'quote',
  ]);
});

test('validateLead : champs facultatifs absents', () => {
  const r = run({
    interests: undefined, email: undefined, message: undefined, locale: undefined,
    sourcePage: undefined, quote: undefined,
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.lead.interests, []);
  assert.equal(r.lead.email, null);
  assert.equal(r.lead.message, null);
  assert.equal(r.lead.locale, 'fr');
  assert.equal(r.lead.sourcePage, '/');
  assert.equal(r.lead.quote, null);
});

test('validateLead : e-mail et message renseignés', () => {
  const r = run({ email: '  Marie.Ngo@Example.COM ', message: '  Bonjour,\n\n  nous   voulons\r\nune démo.  ' });
  assert.equal(r.ok, true);
  assert.equal(r.lead.email, 'marie.ngo@example.com');
  assert.equal(r.lead.message, 'Bonjour,\n\nnous voulons\nune démo.'); // retours à la ligne conservés
});

test('validateLead : espaces multiples réduits à un, accents intacts', () => {
  const r = run({ schoolName: "  Lycée   Bilingue\td'Ébolowa  ", city: ' Yaoundé   IV ' });
  assert.equal(r.ok, true);
  assert.equal(r.lead.schoolName, "Lycée Bilingue d'Ébolowa");
  assert.equal(r.lead.city, 'Yaoundé IV');
});

test('validateLead : requestId normalisé en minuscules', () => {
  const r = run({ requestId: '3F0C8A52-9B1E-4C7D-8A2F-6D5E4C3B2A10' });
  assert.equal(r.ok, true);
  assert.equal(r.lead.requestId, '3f0c8a52-9b1e-4c7d-8a2f-6d5e4c3b2a10');
});

test('validateLead : limites de longueur acceptées', () => {
  const r = run({
    fullName: 'A'.repeat(80), schoolName: 'B'.repeat(120), city: 'C'.repeat(80),
    email: `${'a'.repeat(115)}@x.co`, message: 'x'.repeat(1000),
  });
  assert.equal(r.ok, true);
  assert.equal(r.lead.email.length, 120);
  assert.equal(r.lead.fullName.length, 80);
  assert.equal(r.lead.schoolName.length, 120);
  assert.equal(r.lead.city.length, 80);
  assert.equal(r.lead.message.length, 1000);
});

test('validateLead : tous les rôles, types, tranches et espaces connus sont acceptés', () => {
  for (const role of LEAD_ROLES) assert.equal(run({ role }).ok, true, role);
  for (const schoolType of ['primaire', 'secondaire', 'superieur']) assert.equal(run({ schoolType }).ok, true, schoolType);
  for (const studentRange of STUDENT_RANGES) assert.equal(run({ studentRange }).ok, true, studentRange);
  assert.deepEqual(run({ interests: ['finances', 'pilotage', 'pedagogie'] }).lead.interests, ['finances', 'pilotage', 'pedagogie']);
});

// ---------------------------------------------------------------------------------------
// validateLead — erreurs (un cas par ligne → fields attendu)
// ---------------------------------------------------------------------------------------

const ERROR_CASES = [
  // [libellé, patch, fields attendu]
  ['fullName trop court', { fullName: 'A' }, { fullName: 'too_short' }],
  ['fullName trop court après nettoyage', { fullName: '  A  ' }, { fullName: 'too_short' }],
  ['fullName trop long', { fullName: 'A'.repeat(81) }, { fullName: 'too_long' }],
  ['fullName vide', { fullName: '' }, { fullName: 'required' }],
  ['fullName blanc', { fullName: '   ' }, { fullName: 'required' }],
  ['fullName absent', { fullName: undefined }, { fullName: 'required' }],
  ['fullName null', { fullName: null }, { fullName: 'required' }],
  ['fullName nombre', { fullName: 12345 }, { fullName: 'invalid' }],
  ['fullName objet', { fullName: { a: 1 } }, { fullName: 'invalid' }],
  ['role inconnu', { role: 'prof' }, { role: 'invalid' }],
  ['role vide', { role: '' }, { role: 'required' }],
  ['role absent', { role: undefined }, { role: 'required' }],
  ['role nombre', { role: 3 }, { role: 'invalid' }],
  ['schoolName trop court', { schoolName: 'A' }, { schoolName: 'too_short' }],
  ['schoolName trop long', { schoolName: 'A'.repeat(121) }, { schoolName: 'too_long' }],
  ['schoolName absent', { schoolName: undefined }, { schoolName: 'required' }],
  ['city absent', { city: undefined }, { city: 'required' }],
  ['city trop court', { city: 'Y' }, { city: 'too_short' }],
  ['city trop long', { city: 'Y'.repeat(81) }, { city: 'too_long' }],
  ['schoolType inconnu', { schoolType: 'lycee' }, { schoolType: 'invalid' }],
  ['schoolType absent', { schoolType: undefined }, { schoolType: 'required' }],
  ['studentRange inconnue', { studentRange: '10-20' }, { studentRange: 'invalid' }],
  ['studentRange absente', { studentRange: undefined }, { studentRange: 'required' }],
  ['phone invalide', { phone: '12345' }, { phone: 'invalid' }],
  ['phone camerounais en 7', { phone: '+237 799123456' }, { phone: 'invalid' }],
  ['phone vide', { phone: '' }, { phone: 'required' }],
  ['phone absent', { phone: undefined }, { phone: 'required' }],
  ['phone nombre', { phone: 699123456 }, { phone: 'invalid' }],
  ['email invalide', { email: 'abc' }, { email: 'invalid' }],
  ['email sans domaine', { email: 'marie@' }, { email: 'invalid' }],
  ['email sans point', { email: 'marie@example' }, { email: 'invalid' }],
  ['email avec espace', { email: 'marie ngo@example.com' }, { email: 'invalid' }],
  ['email trop long', { email: `${'a'.repeat(110)}@example.com` }, { email: 'too_long' }],
  ['email nombre', { email: 42 }, { email: 'invalid' }],
  ['message trop long', { message: 'x'.repeat(1001) }, { message: 'too_long' }],
  ['message nombre', { message: 42 }, { message: 'invalid' }],
  ['consent false', { consent: false }, { consent: 'required' }],
  ['consent absent', { consent: undefined }, { consent: 'required' }],
  ['consent chaîne', { consent: 'true' }, { consent: 'required' }],
  ['interests inconnu', { interests: ['compta'] }, { interests: 'invalid' }],
  ['interests mélangé', { interests: ['finances', 'compta'] }, { interests: 'invalid' }],
  ['interests chaîne', { interests: 'pedagogie' }, { interests: 'invalid' }],
  ['interests non-chaîne', { interests: [1] }, { interests: 'invalid' }],
  ['requestId invalide', { requestId: 'abc' }, { requestId: 'invalid' }],
  ['requestId UUID v1', { requestId: 'c232ab00-9414-11ec-b3c8-9f6bdeced846' }, { requestId: 'invalid' }],
  ['requestId absent', { requestId: undefined }, { requestId: 'required' }],
  ['requestId nombre', { requestId: 1 }, { requestId: 'invalid' }],
];

for (const [label, patch, fields] of ERROR_CASES) {
  test(`validateLead erreur : ${label}`, () => {
    assert.deepEqual(run(patch), { ok: false, fields });
  });
}

test('validateLead : toutes les erreurs sont remontées en une fois', () => {
  assert.deepEqual(validateLead({}, NOW), {
    ok: false,
    fields: {
      requestId: 'required', fullName: 'required', role: 'required', schoolName: 'required',
      city: 'required', schoolType: 'required', studentRange: 'required', phone: 'required',
      consent: 'required',
    },
  });
  assert.deepEqual(run({ fullName: 'A', phone: '12345', consent: false }), {
    ok: false, fields: { fullName: 'too_short', phone: 'invalid', consent: 'required' },
  });
});

test('validateLead : corps qui n\'est pas un objet', () => {
  for (const body of [null, undefined, 'x', 42, []]) {
    assert.deepEqual(validateLead(body, NOW), { ok: false, fields: { _body: 'invalid' } });
  }
});

test('validateLead : les codes d\'erreur sont dans l\'ensemble documenté', () => {
  const codes = new Set(['required', 'too_short', 'too_long', 'invalid']);
  for (const [, patch] of ERROR_CASES) {
    for (const code of Object.values(run(patch).fields)) assert.ok(codes.has(code), code);
  }
});

// ---------------------------------------------------------------------------------------
// validateLead — champs ajoutés automatiquement (locale, sourcePage, quote)
// ---------------------------------------------------------------------------------------

test('validateLead : locale invalide → fr', () => {
  assert.equal(run({ locale: 'de' }).lead.locale, 'fr');
  assert.equal(run({ locale: 42 }).lead.locale, 'fr');
  assert.equal(run({ locale: 'en' }).lead.locale, 'en');
});

test('validateLead : sourcePage', () => {
  assert.equal(run({ sourcePage: 'http://x' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: 'tarifs' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: '//evil.example/x' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: '/\\evil.example' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: '/a\nb' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: '/a\u0000b' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: '/a b' }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: 42 }).lead.sourcePage, '/');
  assert.equal(run({ sourcePage: `/${'a'.repeat(200)}` }).lead.sourcePage, '/'); // 201 caractères
  assert.equal(run({ sourcePage: `/${'a'.repeat(199)}` }).lead.sourcePage.length, 200);
  assert.equal(run({ sourcePage: '/en/demo?eleves=420' }).lead.sourcePage, '/en/demo?eleves=420');
  assert.equal(run({ sourcePage: '/' }).lead.sourcePage, '/');
});

test('validateLead : quote invalide → null, la demande reste valide', () => {
  const quote = (patch) => run({ quote: { students: 420, espaces: ['pedagogie'], period: 'annee', ...patch } });
  for (const [label, r] of [
    ['students 0', run({ quote: { students: 0 } })],
    ['students 0 avec le reste', quote({ students: 0 })],
    ['students négatif', quote({ students: -5 })],
    ['students 100001', quote({ students: 100_001 })],
    ['students décimal', quote({ students: 12.5 })],
    ['students chaîne', quote({ students: '420' })],
    ['students NaN', quote({ students: NaN })],
    ['students absent', quote({ students: undefined })],
    ['espaces vide', quote({ espaces: [] })],
    ['espaces inconnu', quote({ espaces: ['compta'] })],
    ['espaces avec doublon', quote({ espaces: ['pedagogie', 'pedagogie'] })],
    ['espaces chaîne', quote({ espaces: 'pedagogie' })],
    ['espaces absent', quote({ espaces: undefined })],
    ['period inconnue', quote({ period: 'mois' })],
    ['period absente', quote({ period: undefined })],
    ['quote chaîne', run({ quote: 'x' })],
    ['quote tableau', run({ quote: [] })],
    ['quote null', run({ quote: null })],
  ]) {
    assert.equal(r.ok, true, label);
    assert.equal(r.lead.quote, null, label);
  }
});

test('validateLead : quote valide, bornes et copie sans champ superflu', () => {
  assert.deepEqual(
    run({ quote: { students: 1, espaces: ['finances', 'pilotage', 'pedagogie'], period: 'trimestre' } }).lead.quote,
    { students: 1, espaces: ['finances', 'pilotage', 'pedagogie'], period: 'trimestre' },
  );
  assert.equal(run({ quote: { students: 100_000, espaces: ['pilotage'], period: 'annee' } }).lead.quote.students, 100_000);
  // Aucun montant n'est stocké : tout champ supplémentaire (total, prix…) est écarté.
  assert.deepEqual(
    run({ quote: { students: 420, espaces: ['pedagogie'], period: 'annee', total: 999_999, currency: 'XAF' } }).lead.quote,
    { students: 420, espaces: ['pedagogie'], period: 'annee' },
  );
});

test('validateLead ne modifie pas l\'entrée', () => {
  const input = valid();
  const copy = JSON.parse(JSON.stringify(input));
  validateLead(input, NOW);
  assert.deepEqual(input, copy);
});

// ---------------------------------------------------------------------------------------
// parseUpdateLeadInput
// ---------------------------------------------------------------------------------------

test('parseUpdateLeadInput : refus', () => {
  for (const [label, data] of [
    ['objet vide', {}],
    ['null', null],
    ['undefined', undefined],
    ['chaîne', 'x'],
    ['tableau', []],
    ['leadId absent', { status: 'contacte' }],
    ['leadId vide', { leadId: '  ', status: 'contacte' }],
    ['leadId nombre', { leadId: 42, status: 'contacte' }],
    ['leadId avec /', { leadId: 'a/b', status: 'contacte' }],
    ['leadId trop long', { leadId: 'x'.repeat(129), status: 'contacte' }],
    ['statut inconnu', { leadId: 'x', status: 'gagne' }],
    ['statut vide', { leadId: 'x', status: '' }],
    ['statut nombre', { leadId: 'x', status: 1 }],
    ['note blanche', { leadId: 'x', note: '   ' }],
    ['note vide', { leadId: 'x', note: '' }],
    ['note trop longue', { leadId: 'x', note: 'y'.repeat(1001) }],
    ['note nombre', { leadId: 'x', note: 42 }],
    ['rien à mettre à jour', { leadId: 'x' }],
    ['rien à mettre à jour (null)', { leadId: 'x', status: null, note: null, convertedSchoolId: null }],
    ['convertedSchoolId vide', { leadId: 'x', convertedSchoolId: '  ' }],
    ['convertedSchoolId nombre', { leadId: 'x', convertedSchoolId: 7 }],
    ['convertedSchoolId avec /', { leadId: 'x', convertedSchoolId: 'a/b' }],
    ['un champ valide ne rattrape pas un champ invalide', { leadId: 'x', status: 'contacte', note: '   ' }],
  ]) {
    const r = parseUpdateLeadInput(data);
    assert.equal(r.ok, false, label);
    assert.equal(typeof r.message, 'string', label);
    assert.ok(r.message.length > 0, label);
  }
});

test('parseUpdateLeadInput : statut seul', () => {
  assert.deepEqual(parseUpdateLeadInput({ leadId: 'x', status: 'contacte' }), {
    ok: true, value: { leadId: 'x', status: 'contacte' },
  });
});

test('parseUpdateLeadInput : tous les statuts connus sont acceptés', () => {
  for (const status of LEAD_STATUSES) {
    assert.deepEqual(parseUpdateLeadInput({ leadId: 'x', status }), { ok: true, value: { leadId: 'x', status } });
  }
});

test('parseUpdateLeadInput : note nettoyée', () => {
  const r = parseUpdateLeadInput({ leadId: 'x', note: '  Rappeler lundi ' });
  assert.equal(r.ok, true);
  assert.equal(r.value.note, 'Rappeler lundi');
  assert.deepEqual(Object.keys(r.value), ['leadId', 'note']);
  assert.equal(parseUpdateLeadInput({ leadId: 'x', note: 'y'.repeat(1000) }).ok, true);
  assert.equal(parseUpdateLeadInput({ leadId: 'x', note: 'a\r\n\r\n  b' }).value.note, 'a\n\nb');
});

test('parseUpdateLeadInput : conversion', () => {
  assert.deepEqual(
    parseUpdateLeadInput({ leadId: '  abc  ', status: 'converti', convertedSchoolId: ' school-1 ', note: 'Signé', extra: 1 }),
    { ok: true, value: { leadId: 'abc', status: 'converti', note: 'Signé', convertedSchoolId: 'school-1' } },
  );
  assert.deepEqual(parseUpdateLeadInput({ leadId: 'x', convertedSchoolId: 's1' }), {
    ok: true, value: { leadId: 'x', convertedSchoolId: 's1' },
  });
  // null équivaut à absent
  assert.deepEqual(parseUpdateLeadInput({ leadId: 'x', status: 'perdu', note: null }), {
    ok: true, value: { leadId: 'x', status: 'perdu' },
  });
});

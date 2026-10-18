const test = require('node:test');
const assert = require('node:assert/strict');

const { buildLeadEmail } = require('../src/lib/leadEmail');

const SUPERADMIN_URL = 'https://nova-aura-admin.web.app';

const baseLead = () => ({
  requestId: 'L1',
  fullName: 'Marie Ngo',
  role: 'directeur',
  schoolName: "École <script>alert(1)</script> d'Ébolowa",
  city: 'Ebolowa',
  schoolType: 'secondaire',
  studentRange: '301-800',
  interests: ['pedagogie', 'finances'],
  phone: '+237699123456',
  email: 'marie@example.com',
  message: 'Bonjour,\nnous voulons une <b>démo</b> & un devis.',
  consent: true,
  locale: 'fr',
  sourcePage: '/tarifs',
  quote: { students: 420, espaces: ['pedagogie', 'finances'], period: 'annee' },
});

test('objet, HTML échappé, accents conservés, lien vers la fiche', () => {
  const lead = baseLead();
  const m = buildLeadEmail(lead, 'L1', SUPERADMIN_URL);

  assert.equal(m.subject, "Nouvelle demande de démo — École <script>alert(1)</script> d'Ébolowa (Ebolowa)");
  assert.ok(!m.html.includes('<script>'));
  assert.ok(m.html.includes('&lt;script&gt;'));
  assert.ok(m.html.includes('Ébolowa'));
  assert.ok(m.html.includes('https://nova-aura-admin.web.app/prospects?lead=L1'));
  assert.ok(m.text.includes(lead.phone));
  assert.ok(m.text.includes('https://nova-aura-admin.web.app/prospects?lead=L1'));
});

test('le message du prospect est échappé dans le HTML mais lisible dans le texte brut', () => {
  const m = buildLeadEmail(baseLead(), 'L1', SUPERADMIN_URL);

  assert.ok(!m.html.includes('<b>démo</b>'));
  assert.ok(m.html.includes('&lt;b&gt;démo&lt;/b&gt; &amp; un devis.'));
  assert.ok(m.html.includes('Bonjour,<br>nous voulons'));
  assert.ok(m.text.includes('<b>démo</b> & un devis.'));
});

test('le texte liste tous les champs de la demande', () => {
  const lead = baseLead();
  const { text } = buildLeadEmail(lead, 'L1', SUPERADMIN_URL);

  for (const expected of [
    'Marie Ngo',
    'directeur',
    "École <script>alert(1)</script> d'Ébolowa",
    'Ebolowa',
    'secondaire',
    '301-800',
    'pedagogie, finances',
    '+237699123456',
    'marie@example.com',
    'Bonjour,',
    'fr',
    '/tarifs',
    '420 élèves · pedagogie, finances · annee',
    'L1',
  ]) {
    assert.ok(text.includes(expected), `texte sans « ${expected} »`);
  }
});

test('le HTML liste les champs, avec le devis indicatif', () => {
  const { html } = buildLeadEmail(baseLead(), 'L1', SUPERADMIN_URL);

  for (const expected of ['Marie Ngo', 'secondaire', '301-800', '+237699123456', 'marie@example.com', '/tarifs']) {
    assert.ok(html.includes(expected), `HTML sans « ${expected} »`);
  }
  assert.ok(html.includes('420 élèves · pedagogie, finances · annee'));
});

test('champs facultatifs absents : tiret, pas de « null »', () => {
  const lead = { ...baseLead(), email: null, message: null, quote: null, interests: [] };
  const { html, text } = buildLeadEmail(lead, 'L1', SUPERADMIN_URL);

  for (const out of [html, text]) {
    assert.ok(!out.includes('null'));
    assert.ok(!out.includes('undefined'));
    assert.ok(out.includes('—'));
  }
});

test("l'URL du super-admin est normalisée et l'identifiant encodé", () => {
  const withSlash = buildLeadEmail(baseLead(), 'L1', `${SUPERADMIN_URL}/`);
  assert.ok(withSlash.text.includes('https://nova-aura-admin.web.app/prospects?lead=L1'));
  assert.ok(!withSlash.text.includes('app//prospects'));

  const odd = buildLeadEmail(baseLead(), 'a b&c', SUPERADMIN_URL);
  assert.ok(odd.text.includes('/prospects?lead=a%20b%26c'));
  assert.ok(!odd.html.includes('lead=a b&c'));
});

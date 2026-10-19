# Novaskul — site vitrine : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mettre en ligne `novaskul.com`, une vitrine FR/EN statique qui convertit en demandes de démo (formulaire + WhatsApp), enregistrées dans `/leads`, notifiées par e-mail et gérées dans une page « Prospects » du super-admin.

**Architecture:** Nouvelle app `site/` (Astro statique, scripts vanilla TS, sans React) dans les workspaces npm ; calcul des prix isolé dans `packages/pricing` ; marque (couleurs, SVG du logo) dans `@nova-school/ui/brand`. Côté backend, une fonction HTTPS publique `submitDemoRequest` (logique pure testée + enveloppe Firebase mince) et un callable `updateLead` ; lecture des prospects directe dans Firestore par le super-admin, comme le reste de l'app.

**Tech Stack:** Astro 7.3.5, Tailwind 3 via PostCSS (preset `packages/ui`), Vitest 5.0.3, TypeScript ^5.5.4, Firebase Functions v2 (CommonJS, Node 22), Firestore, API REST Resend, Firebase Hosting, Cloudflare Web Analytics.

**Spec:** `docs/superpowers/specs/2026-10-18-novaskul-site-vitrine-design.md` (contexte : `docs/superpowers/specs/2026-10-18-novaskul-saas-vision.md`).

## Global Constraints

- Versions exactes : `astro` 7.3.5, `@astrojs/check` 0.9.10, `vitest` 5.0.3, `@fontsource-variable/inter` 5.3.0, `typescript` ^5.5.4 ; Tailwind/PostCSS/Autoprefixer aux versions déjà utilisées par `super-admin` (`tailwindcss` ^3.4.7, `postcss` ^8.4.40, `autoprefixer` ^10.4.19). `@astrojs/tailwind` est exclu (ne supporte pas Astro 7).
- Node ≥ 22.22.0 pour `site/` (exigence d'Astro 7 ; la machine a Node 26.8.2). Les functions restent en runtime `nodejs22`.
- Aucune nouvelle dépendance dans `backend/functions` : e-mail via `fetch` global, tests via `node --test`.
- Aucun React dans `site/` ; JavaScript client limité à des `<script>` vanilla TS (calculateur, formulaire, menu mobile).
- Astro 7 : fichier de config en `.mjs` (les `.cjs` ne sont plus acceptés), compilateur strict (balises non fermées et imbrications invalides comme `<div>` dans `<p>` = erreur de build), `compressHTML` vaut `'jsx'` : ajouter `{" "}` quand un espace entre éléments inline doit être conservé.
- Chaque texte visible de la vitrine existe en FR et en EN ; `en.ts` est typé `Dict = typeof fr`, donc toute clé manquante casse `astro check`.
- Couleurs : boutons principaux fond `jade-700` `#027A48`, survol `jade-800` `#05603A`, texte blanc ; marque `jade-500` `#12B76A` ; étoile `star` `#F5B700` purement décorative. Les apps gardent `brand` indigo.
- Contenu : ne revendiquer que ce qui existe dans le code (table de vérité de la Tâche 10) ; pas de faux témoignages ni de faux logos ; chiffres non mesurés et éléments conditionnels marqués `// À VALIDER` dans les dictionnaires ; champs légaux inconnus écrits `[À COMPLÉTER : …]`.
- Backend : région via `REGION` (`europe-west1`), erreurs via `lib/errors.js`, aucune écriture client autorisée par les règles (`allow write: if false`).
- Avant la première tâche : `npm install` à la racine du worktree. Sans ça, Node remonte au `node_modules` du checkout principal, qui n'a pas les nouvelles dépendances.
- Commits : aucune identité git n'est configurée sur la machine. Committer avec `git -c user.name="stevesoft-dark" -c user.email="pisciniaustrini@gmail.com" commit …` et le trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Écarts assumés par rapport à la spec

1. **Sitemap maison** (`src/pages/sitemap.xml.ts`) à la place de `@astrojs/sitemap` : avec des slugs traduits (`/tarifs` ↔ `/en/pricing`), le plugin ne sait pas apparier les alternates hreflang.
2. **Pas de routage i18n intégré d'Astro** : la correspondance FR/EN des slugs passe par `src/i18n/routes.ts`. Les helpers `astro:i18n` ne traduisent pas les slugs.
3. **Logo en module SVG indépendant de tout framework** (`@nova-school/ui/brand`) plutôt qu'un composant React, puisque la vitrine n'a pas de React. L'enveloppe React viendra avec le sous-projet 3.
4. **Conversions** : Cloudflare Web Analytics n'a pas d'événements personnalisés. Une demande réussie redirige donc vers `/demo/merci` (`/en/demo/thanks`), compté comme une page vue, et `/leads` (avec `sourcePage`) reste la mesure de référence. Les clics WhatsApp ne sont pas mesurés en V1.
5. **Champ `requestId`** (UUID v4 généré à l'affichage du formulaire) qui sert d'identifiant au document `/leads/{requestId}` : un double envoi ou un nouvel essai après coupure réseau ne crée pas de doublon.
6. **Champ `quote` invalide** : il est ignoré et stocké `null`, sans renvoyer d'erreur. Il est produit par le calculateur, donc le visiteur n'y est pour rien.

## Review Focus

1. Un téléphone saisi avec des espaces, points, tirets ou le préfixe `00237` (« 6 99 12 34 56 », « 00237699123456 ») doit être normalisé, pas rejeté. Tests : Tâches 2 et 12.
2. Un double clic sur « Envoyer » ou un nouvel essai après une coupure 3G ne doit pas créer deux prospects ni deux e-mails. Test « exists → 201 sans notification » : Tâche 3.
3. Le nombre d'élèves du calculateur saisi « 1 200 », vide, 0, négatif, décimal ou supérieur à 100 000 doit afficher une indication, jamais `NaN` ni un total faux. Tests `parseStudents` : Tâche 11.
4. Un nom d'école avec accents ou du HTML (« Collège Saint-Joseph d'Ébolowa », `<script>`) doit garder ses accents et être échappé dans l'e-mail. Tests : Tâches 2 et 3.
5. Changer de langue sur une page au slug traduit, ou sur une URL inconnue, doit mener à la bonne page ou à l'accueil de l'autre langue, jamais à une 404. `/enseignants` ne doit pas être pris pour une page anglaise. Tests `alternatePath` / `localeForPath` : Tâche 7.

---

### Task 1: `packages/pricing` — grille et calcul des devis

**Files:**
- Create: `packages/pricing/package.json`, `packages/pricing/tsconfig.json`, `packages/pricing/src/config.ts`, `packages/pricing/src/quote.ts`, `packages/pricing/src/index.ts`
- Test: `packages/pricing/test/quote.test.ts`
- Modify: `package.json` (racine) — ajouter le script `"test": "npm run test --workspaces --if-present"`

**Interfaces:**
- Produces (exporté par `@nova-school/pricing`, `main`/`exports` → `./src/index.ts`, `"type": "module"`) :
  - `type EspaceId = 'pedagogie' | 'finances' | 'pilotage'` ; `const ESPACES: readonly EspaceId[] = ['pedagogie', 'finances', 'pilotage']` (ordre canonique)
  - `type Period = 'trimestre' | 'annee'` ; `type TierId = 'decouverte' | 'essentiel' | 'etablissement' | 'grand' | 'sur_devis'`
  - `interface Tier { id: TierId; maxStudents: number | null; prices: Record<EspaceId, number> | null; free: boolean }`
  - `interface PricingConfig { currency: 'XAF'; tiers: Tier[]; packDiscount: number; annualDiscount: number; trimestresParAn: number; roundTo: number }`
  - `const defaultPricing: PricingConfig` (valeurs de la spec §9.1, commentaire `// Valeurs d'exemple à remplacer par le propriétaire`)
  - `tierForStudents(students: number, config?: PricingConfig): Tier`
  - `computeQuote(input: { students: number; espaces: EspaceId[]; period: Period }, config?: PricingConfig): Quote` — `Quote` exactement comme spec §9.1
  - `startingPrice(tier: Tier): number | null` — plus petit prix par trimestre parmi les espaces ; `0` si `free` ; `null` pour `sur_devis`

- [ ] **Step 1: Créer le package** (`package.json` : nom `@nova-school/pricing`, scripts `"test": "vitest run"` et `"typecheck": "tsc --noEmit"`, devDependencies `vitest` 5.0.3 et `typescript` ^5.5.4 ; `tsconfig.json` strict, `module`/`moduleResolution` `ESNext`/`Bundler`, `noEmit`), puis `npm install` à la racine.

- [ ] **Step 2: Écrire les tests qui échouent** dans `test/quote.test.ts` :

```ts
// tierForStudents
it.each([[1,'decouverte'],[50,'decouverte'],[51,'essentiel'],[300,'essentiel'],[301,'etablissement'],
         [800,'etablissement'],[801,'grand'],[2000,'grand'],[2001,'sur_devis']])(
  '%i élèves → %s', (n, id) => expect(tierForStudents(n).id).toBe(id));
it.each([0, -5, 12.5, NaN])('rejette %s élèves', (n) => expect(() => tierForStudents(n)).toThrow(RangeError));

// computeQuote
expect(computeQuote({ students: 30, espaces: ['pedagogie'], period: 'annee' })).toEqual({ kind: 'free', tierId: 'decouverte' });
expect(computeQuote({ students: 2500, espaces: ['pedagogie'], period: 'trimestre' })).toEqual({ kind: 'devis', tierId: 'sur_devis' });
expect(computeQuote({ students: 120, espaces: ['pedagogie'], period: 'trimestre' }))
  .toMatchObject({ kind: 'priced', tierId: 'essentiel', fullPrice: 25000, total: 25000, savings: 0,
                   lines: [{ espace: 'pedagogie', perTrimestre: 25000 }] });
expect(computeQuote({ students: 120, espaces: ['pedagogie', 'finances'], period: 'annee' }))
  .toMatchObject({ fullPrice: 135000, total: 114800, savings: 20200 });            // 114 750 arrondi à 114 800
expect(computeQuote({ students: 120, espaces: ['pedagogie', 'finances', 'pilotage'], period: 'trimestre' }))
  .toMatchObject({ fullPrice: 55000, total: 44000, savings: 11000 });
expect(computeQuote({ students: 120, espaces: ['pedagogie', 'finances', 'pilotage'], period: 'annee' }))
  .toMatchObject({ fullPrice: 165000, total: 112200, savings: 52800 });            // exemple de référence de la spec
expect(computeQuote({ students: 500, espaces: ['pilotage', 'finances', 'pedagogie'], period: 'annee' }))
  .toMatchObject({ tierId: 'etablissement', fullPrice: 330000, total: 224400, savings: 105600 });
expect(computeQuote({ students: 120, espaces: ['pilotage', 'pedagogie'], period: 'trimestre' }).lines
  .map((l) => l.espace)).toEqual(['pedagogie', 'pilotage']);                      // ordre canonique
it.each([[[]], [['pedagogie', 'pedagogie']], [['compta']]])('rejette espaces %j', (espaces) =>
  expect(() => computeQuote({ students: 120, espaces: espaces as EspaceId[], period: 'trimestre' })).toThrow(RangeError));
// tous les montants sont des entiers
const q = computeQuote({ students: 999, espaces: ['finances'], period: 'annee' });
if (q.kind === 'priced') [q.fullPrice, q.total, q.savings].forEach((v) => expect(Number.isInteger(v)).toBe(true));

// startingPrice
expect(startingPrice(tierForStudents(120))).toBe(10000);
expect(startingPrice(tierForStudents(10))).toBe(0);
expect(startingPrice(tierForStudents(5000))).toBeNull();
```

- [ ] **Step 3: Lancer pour vérifier l'échec** — `npm test --workspace @nova-school/pricing` → FAIL (modules introuvables).

- [ ] **Step 4: Implémenter `config.ts`, `quote.ts`, `index.ts`** — formule exacte de la spec §9.1 : `total = Math.round(base × packFactor × periodFactor / roundTo) × roundTo`, avec `packFactor = 1 − packDiscount` seulement si les 3 espaces sont choisis, et `periodFactor = trimestresParAn × (1 − annualDiscount)` en annuel (`1` sinon).

- [ ] **Step 5: Vérifier** — `npm test --workspace @nova-school/pricing` → tous PASS ; `npm run typecheck --workspace @nova-school/pricing` → 0 erreur.

- [ ] **Step 6: Commit** — `feat(pricing): grille Novaskul et calcul des devis`

---

### Task 2: Validation des demandes de démo (backend, pur)

**Files:**
- Create: `backend/functions/src/lib/leadValidation.js`
- Test: `backend/functions/test/leadValidation.test.js`
- Modify: `backend/functions/package.json` — script `"test": "node --test test/"`

**Interfaces:**
- Consumes: `SCHOOL_TYPES` de `src/config/constants.js`.
- Produces (CommonJS) :
  - constantes `LEAD_ROLES = ['fondateur','directeur','censeur','econome','autre']`, `STUDENT_RANGES = ['0-50','51-300','301-800','801-2000','2000+']`, `ESPACES = ['pedagogie','finances','pilotage']`, `LEAD_STATUSES = ['nouveau','contacte','demo_planifiee','converti','perdu']`
  - `normalizePhone(raw) → string | null` (règles de la spec §7.1 ; supprime espaces, points, tirets et parenthèses ; `00` initial → `+`)
  - `isSpam(input, nowMs) → boolean` : `true` si `website` est une chaîne non vide, si `renderedAt` n'est pas un nombre, ou si `nowMs − renderedAt` < 3 000 ou > 86 400 000
  - `validateLead(input, nowMs) → { ok: true, lead } | { ok: false, fields }`. Les codes d'erreur sont `'required' | 'too_short' | 'too_long' | 'invalid'`. `lead` = `{ requestId, fullName, role, schoolName, city, schoolType, studentRange, interests, phone, email, message, consent: true, locale, sourcePage, quote }`. Les chaînes sont nettoyées (`trim`, espaces multiples réduits à un). `email` et `message` vides valent `null`. `interests` est dédoublonné. `locale` invalide → `'fr'`. `sourcePage` ne commençant pas par `/` ou de plus de 200 caractères → `'/'`. `quote` invalide → `null`. `requestId` doit être un UUID v4.
  - `parseUpdateLeadInput(data) → { ok: true, value: { leadId, status?, note?, convertedSchoolId? } } | { ok: false, message }`

- [ ] **Step 1: Écrire les tests qui échouent** (`node:test` + `node:assert/strict`) :

```js
const valid = () => ({ requestId: '3f0c8a52-9b1e-4c7d-8a2f-6d5e4c3b2a10', fullName: '  Marie   Ngo ', role: 'directeur',
  schoolName: "Collège Saint-Joseph d'Ébolowa", city: 'Ebolowa', schoolType: 'secondaire', studentRange: '301-800',
  interests: ['pedagogie', 'pedagogie'], phone: '6 99 12 34 56', email: '', message: '', consent: true,
  locale: 'fr', sourcePage: '/tarifs', quote: { students: 420, espaces: ['pedagogie'], period: 'annee' },
  website: '', renderedAt: NOW - 10_000 });

// normalizePhone — même tableau que la Tâche 12
for (const [raw, out] of [['6 99 12 34 56','+237699123456'], ['+237 699-12-34-56','+237699123456'],
  ['00237699123456','+237699123456'], ['237699123456','+237699123456'], ['222 23 45 67','+237222234567'],
  ['+33 6 12 34 56 78','+33612345678'], ['12345',null], ['+237 799123456',null], ['',null]])
  test(`normalizePhone ${raw}`, () => assert.equal(normalizePhone(raw), out));

// validateLead
const r = validateLead(valid(), NOW);
assert.equal(r.ok, true);
assert.equal(r.lead.fullName, 'Marie Ngo');
assert.equal(r.lead.schoolName, "Collège Saint-Joseph d'Ébolowa");          // accents conservés
assert.deepEqual(r.lead.interests, ['pedagogie']);
assert.equal(r.lead.email, null); assert.equal(r.lead.message, null);
assert.equal(r.lead.phone, '+237699123456');
assert.deepEqual(r.lead.quote, { students: 420, espaces: ['pedagogie'], period: 'annee' });
// erreurs : un cas par ligne → fields attendu
// fullName 'A' → too_short ; 'A'.repeat(81) → too_long ; role 'prof' → invalid ; schoolType 'lycee' → invalid
// studentRange '10-20' → invalid ; phone '12345' → invalid ; email 'abc' → invalid ; message 'x'.repeat(1001) → too_long
// consent false → required ; interests ['compta'] → invalid ; requestId 'abc' → invalid ; city absent → required
// quote { students: 0 } → ok:true et lead.quote === null ; locale 'de' → lead.locale 'fr' ; sourcePage 'http://x' → '/'

// isSpam
assert.equal(isSpam({ ...valid(), website: 'x' }, NOW), true);
assert.equal(isSpam({ ...valid(), renderedAt: NOW - 1000 }, NOW), true);
assert.equal(isSpam({ ...valid(), renderedAt: NOW - 25 * 3600_000 }, NOW), true);
assert.equal(isSpam({ ...valid(), renderedAt: undefined }, NOW), true);
assert.equal(isSpam(valid(), NOW), false);

// parseUpdateLeadInput
// {} → ok:false ; { leadId:'x', status:'gagne' } → ok:false ; { leadId:'x', note:'   ' } → ok:false
// { leadId:'x', note:'y'.repeat(1001) } → ok:false ; { leadId:'x' } → ok:false (rien à mettre à jour)
// { leadId:'x', status:'contacte' } → ok:true ; { leadId:'x', note:'  Rappeler lundi ' } → value.note 'Rappeler lundi'
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `cd backend/functions && node --test test/` → FAIL (module introuvable).
- [ ] **Step 3: Implémenter `leadValidation.js`** avec les limites de longueur de la spec §7.1 (fullName 2–80, schoolName 2–120, city 2–80, email ≤ 120, message ≤ 1 000, note 1–1 000 ; quote : `students` entier 1–100 000, `espaces` sous-ensemble non vide sans doublon, `period` dans l'énumération).
- [ ] **Step 4: Vérifier** — `node --test test/` → tous PASS.
- [ ] **Step 5: Commit** — `feat(leads): validation des demandes de démo`

---

### Task 3: Fonction publique `submitDemoRequest`

**Files:**
- Create: `backend/functions/src/lib/demoRequestHandler.js`, `backend/functions/src/lib/rateLimit.js`, `backend/functions/src/lib/leadEmail.js`, `backend/functions/src/services/email.js`, `backend/functions/src/modules/leads/submitDemoRequest.js`, `backend/functions/src/modules/leads/index.js`
- Test: `backend/functions/test/demoRequestHandler.test.js`, `backend/functions/test/rateLimit.test.js`, `backend/functions/test/leadEmail.test.js`
- Modify: `backend/functions/src/index.js` (ajouter `...require('./modules/leads')`), `backend/firestore.rules`, `backend/firestore.indexes.json`

**Interfaces:**
- Consumes: `isSpam`, `validateLead` (Tâche 2) ; `escapeHtml` (`lib/htmlEscape.js`) ; `db`, `FieldValue`, `Timestamp` (`config/admin.js`).
- Produces :
  - `handleDemoRequest(req, deps) → Promise<{ status: number, body: object }>` avec `req = { method, origin, contentLength, body, ip }` et `deps = { allowedOrigins: string[], now(): number, hashIp(ip): string, consumeRateLimit(ipHash, nowMs): Promise<boolean>, createLead(leadId, data): Promise<'created'|'exists'>, notify(leadId, lead): Promise<void>, recordNotification(leadId, { ok: true } | { ok: false, error: string }): Promise<void>, log(level, message, extra?): void }`
  - `corsHeaders(origin, allowedOrigins) → Record<string,string>` : `{ 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '3600' }` si l'origine est autorisée, sinon `{ Vary: 'Origin' }`
  - `RATE_LIMIT_PER_HOUR = 5` ; `rateLimitKey(ipHash, nowMs) → 'lead_{ipHash}_{AAAAMMJJHH}'` (heure UTC) ; `consumeRateLimit(db, key, nowMs) → Promise<boolean>`
  - `buildLeadEmail(lead, leadId, superadminUrl) → { subject, html, text }`
  - `sendEmail({ apiKey, from, to, subject, html, text, idempotencyKey }) → Promise<{ id }>`
  - Cloud Function exportée `submitDemoRequest` ; collection `/leads/{requestId}` ; collection `/rateLimits/{key}`

- [ ] **Step 1: Écrire les tests qui échouent.** `demoRequestHandler.test.js` utilise des faux `deps` qui enregistrent leurs appels, avec `allowedOrigins: ['https://novaskul.com']` :

```js
// method 'GET' → 405 ; origin 'https://evil.com' → 403 ; origin undefined → 403
// contentLength 20_000 → 413 ; body null / [] / 'x' → 400 { error:'validation', fields:{ _body:'invalid' } }
// honeypot (website:'x') → 201 { ok:true }, createLead et consumeRateLimit NON appelés
// champ invalide → 400 { error:'validation', fields:{ phone:'invalid' } }
// consumeRateLimit → false → 429 { error:'rate_limited' }, createLead NON appelé
// cas nominal → 201 { ok:true } ; createLead appelé avec (requestId, data) où data contient
//   status:'nouveau', notes:[], ipHash:'h', convertedSchoolId:null, notifiedAt:null, notifyError:null,
//   et tous les champs de lead ; notify appelé 1 fois ; recordNotification(requestId, { ok:true })
// createLead → 'exists' → 201, notify NON appelé                               (Review Focus 2)
// notify rejette Error('boom') → 201 et recordNotification(requestId, { ok:false, error:'boom' })
// createLead rejette → 500 { error:'internal' } et log('error', …) appelé
// corsHeaders('https://novaskul.com', allowed)['Access-Control-Allow-Origin'] === 'https://novaskul.com'
// corsHeaders('https://evil.com', allowed) n'a pas de clé Access-Control-Allow-Origin
```

`rateLimit.test.js` :
```js
assert.equal(rateLimitKey('abc', Date.UTC(2026, 9, 18, 7, 59)), 'lead_abc_2026101807');
assert.equal(rateLimitKey('abc', Date.UTC(2026, 9, 18, 8, 0)), 'lead_abc_2026101808');
```

`leadEmail.test.js` (pour `lead.schoolName = 'École <script>alert(1)</script> d\'Ébolowa'`, `city: 'Ebolowa'`) :
```js
const m = buildLeadEmail(lead, 'L1', 'https://nova-aura-admin.web.app');
assert.equal(m.subject, "Nouvelle demande de démo — École <script>alert(1)</script> d'Ébolowa (Ebolowa)");
assert.ok(!m.html.includes('<script>')); assert.ok(m.html.includes('&lt;script&gt;'));
assert.ok(m.html.includes('Ébolowa'));
assert.ok(m.html.includes('https://nova-aura-admin.web.app/prospects?lead=L1'));
assert.ok(m.text.includes(lead.phone));
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `node --test test/` → les 3 nouveaux fichiers en FAIL.
- [ ] **Step 3: Implémenter `demoRequestHandler.js`, `rateLimit.js`, `leadEmail.js`, `services/email.js`.**
  - Ordre dans le handler : méthode → origine → taille → corps → anti-spam → validation → limite de débit → création → notification (spec §7.2).
  - `consumeRateLimit` passe par une transaction : lecture de `count` ; si `count ≥ RATE_LIMIT_PER_HOUR`, renvoie `false` ; sinon écrit `{ count: count + 1, expiresAt: Timestamp.fromMillis(nowMs + 2 h) }` en `merge` et renvoie `true`.
  - `sendEmail` fait un POST sur `https://api.resend.com/emails` avec les en-têtes `Authorization: Bearer …`, `Content-Type: application/json` et `Idempotency-Key`. Il passe `from`, `to`, `subject`, `html` et `text` dans le corps. Sur une réponse non 2xx, il lève `Error(\`resend_${status}: ${texte tronqué à 200}\`)`.
  - Le texte de l'e-mail liste tous les champs de la demande, plus le lien `{SUPERADMIN_URL}/prospects?lead={id}`.
- [ ] **Step 4: Écrire l'enveloppe `submitDemoRequest.js`.**
  - Elle utilise `onRequest({ region: REGION, secrets: [RESEND_API_KEY, LEAD_HASH_SALT] })` et les paramètres suivants :
    - `defineSecret('RESEND_API_KEY')`, `defineSecret('LEAD_HASH_SALT')` ;
    - `defineString('NOTIFY_EMAIL')` ;
    - `defineString('NOTIFY_FROM', { default: 'Novaskul <onboarding@resend.dev>' })` ;
    - `defineString('SITE_ORIGINS', { default: 'https://novaskul.com,https://www.novaskul.com,http://localhost:4321' })` ;
    - `defineString('SUPERADMIN_URL', { default: 'https://nova-aura-admin.web.app' })`.
  - CORS : elle applique `corsHeaders` à chaque réponse, et répond `204` à une requête `OPTIONS` venant d'une origine autorisée (`403` sinon).
  - `ip = req.ip || premier élément de x-forwarded-for || 'unknown'` (protection au mieux, c'est assumé).
  - `hashIp` : HMAC-SHA256 hexadécimal tronqué à 32 caractères.
  - `createLead` fait `db.doc('leads/' + id).create({ ...data, createdAt, updatedAt: FieldValue.serverTimestamp() })`. L'erreur gRPC `ALREADY_EXISTS` (code 6) donne `'exists'`.
  - `recordNotification` écrit `notifiedAt: serverTimestamp()` ou `notifyError`.
  - `notify` appelle `sendEmail` avec la clé d'idempotence `lead-{id}`.
- [ ] **Step 5: Règles et index.**
  - Dans `firestore.rules`, au niveau de `match /databases/{database}/documents`, ajouter `match /leads/{leadId} { allow read: if isSuperadmin(); allow write: if false; }` et `match /rateLimits/{key} { allow read, write: if false; }`.
  - Dans `firestore.indexes.json`, ajouter l'index `leads (status ASC, createdAt DESC)` et le `fieldOverrides` `{ "collectionGroup": "rateLimits", "fieldPath": "expiresAt", "ttl": true, "indexes": [] }`. Si le déploiement refuse le TTL, l'activer à la main dans la console et le noter dans le README (Tâche 13).
- [ ] **Step 6: Vérifier** — `node --test test/` → tous PASS ; `node -e "require('./src/index.js')"` depuis `backend/functions`, après `npm install` dans ce dossier → aucun crash au chargement.
- [ ] **Step 7: Commit** — `feat(leads): fonction publique submitDemoRequest et notification e-mail`

---

### Task 4: Callable `updateLead`

**Files:**
- Create: `backend/functions/src/modules/leads/updateLead.js`
- Modify: `backend/functions/src/modules/leads/index.js`

**Interfaces:**
- Consumes: `parseUpdateLeadInput` (Tâche 2), `requireSuperadmin`, `invalidArgument`, `notFound` (`lib/errors.js`).
- Produces: callable `updateLead({ leadId, status?, note?, convertedSchoolId? }) → { ok: true }`.

- [ ] **Step 1: Implémenter** — `onCall({ region: REGION })`, `requireSuperadmin(request.auth)`, `parseUpdateLeadInput` (si `ok: false`, appeler `invalidArgument(message)`), lire le document (absent → `notFound('Demande introuvable.')`), puis `update` avec `updatedAt: serverTimestamp()`, `status` et `convertedSchoolId` s'ils sont fournis, et `notes: FieldValue.arrayUnion({ text, at: Timestamp.now(), by: request.auth.uid })` si une note est fournie (`serverTimestamp` est interdit dans `arrayUnion`).
- [ ] **Step 2: Vérifier** — `node --test test/` → PASS ; `node -e "require('./src/index.js')"` → OK. Le test fonctionnel se fait en Tâche 14.
- [ ] **Step 3: Commit** — `feat(leads): callable updateLead pour le super-admin`

---

### Task 5: Marque Novaskul et badge de navigation dans `packages/ui`

**Files:**
- Create: `packages/ui/src/brand/colors.ts`, `packages/ui/src/brand/logo.ts`, `packages/ui/src/brand/index.ts`
- Test: `packages/ui/test/brand.test.ts`
- Modify: `packages/ui/package.json` (export `"./brand": "./src/brand/index.ts"`, script `"test": "vitest run"`, devDependency `vitest` 5.0.3), `packages/ui/tsconfig.json` (`"allowImportingTsExtensions": true`), `packages/ui/tailwind-preset.cjs` (gammes `jade` et `star`), `packages/ui/src/types.ts` (`NavItem.badge?: number`), `packages/ui/src/components/Sidebar.tsx`, `packages/ui/src/components/Drawer.tsx`, `packages/ui/src/components/icons.tsx` (`InboxIcon`)

**Interfaces:**
- Produces :
  - `JADE: Record<25|50|100|200|300|400|500|600|700|800|900, string>` (valeurs de la spec §3), `STAR = '#F5B700'`, `BRAND_INK = '#0F2A1E'`
  - `logoIconSvg(opts?: { size?: number; title?: string }) → string` : SVG `viewBox="0 0 56 56"` dont la géométrie est fixée par la spec §3 (carrés en `x2/y2`, `x2/y30`, `x30/y30` de 24×24 avec `rx="7"`, de couleurs `JADE[500]`, `JADE[600]`, `JADE[300]` ; étoile `M42 2Q44 12 54 14Q44 16 42 26Q40 16 30 14Q40 12 42 2Z` remplie avec `STAR`). Avec `title` : `role="img"` et `<title>`. Sans : `aria-hidden="true"`. Taille par défaut : 40.
  - Les imports relatifs de `src/brand/` utilisent l'extension `.ts`, pour que Node puisse les exécuter directement (Tâche 8).
  - `NavItem.badge?: number` : quand `badge > 0`, `Sidebar` et `Drawer` affichent une pastille (`ml-auto rounded-full bg-brand-600 px-2 text-caption text-white`) avec le texte `sr-only` « nouveaux ».
  - Composant `InboxIcon`, dans le même style que les icônes existantes.

- [ ] **Step 1: Écrire les tests qui échouent** (`test/brand.test.ts`) :

```ts
const svg = logoIconSvg();
expect(svg).toContain('viewBox="0 0 56 56"');
['#12B76A', '#039855', '#6CE9A6', '#F5B700'].forEach((c) => expect(svg).toContain(c));
expect(svg).toContain('aria-hidden="true"');
expect(svg).toContain('width="40"');
const titled = logoIconSvg({ size: 28, title: 'Novaskul' });
expect(titled).toContain('role="img"'); expect(titled).toContain('<title>Novaskul</title>'); expect(titled).toContain('width="28"');
expect(JADE[700]).toBe('#027A48');
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `npm test --workspace @nova-school/ui` → FAIL.
- [ ] **Step 3: Implémenter le module `brand`, les gammes du preset (`jade` avec les 11 stops de la spec, `star: { DEFAULT: '#F5B700' }`), `NavItem.badge`, la pastille dans Sidebar et Drawer, et `InboxIcon`.**
- [ ] **Step 4: Vérifier** — `npm test --workspace @nova-school/ui` → PASS ; `npm run typecheck` (racine) → 0 erreur dans `admin-school` et `super-admin`.
- [ ] **Step 5: Commit** — `feat(ui): marque Novaskul (jade, logo SVG) et badge de navigation`

---

### Task 6: Page « Prospects » du super-admin

**Files:**
- Create: `super-admin/src/lib/leads.ts`, `super-admin/src/pages/Prospects.tsx`
- Modify: `super-admin/package.json` (dépendance `"@nova-school/pricing": "*"`), `super-admin/src/lib/callables.ts`, `super-admin/src/App.tsx`, `super-admin/src/components/nav.tsx`, `super-admin/src/components/Layout.tsx`, `super-admin/src/pages/NewSchool.tsx`

**Interfaces:**
- Consumes: `computeQuote` (Tâche 1) ; callable `updateLead` (Tâche 4) ; `NavItem.badge`, `InboxIcon` (Tâche 5) ; modèle `/leads` (spec §7.3).
- Produces :
  - `type LeadStatus = 'nouveau' | 'contacte' | 'demo_planifiee' | 'converti' | 'perdu'` ; `interface Lead` (champs de la spec §7.3, `createdAt: Date`, `notes: { text: string; at: Date; by: string }[]`)
  - `LEAD_STATUS_LABELS` : Nouveau, Contacté, Démo planifiée, Converti, Perdu ; `LEAD_STATUS_TONES` : `info`, `neutral`, `warning`, `success`, `danger` ; `ROLE_LABELS`, `STUDENT_RANGE_LABELS`, `TIER_LABELS: Record<TierId, string>` (Découverte, Essentiel, Établissement, Grand établissement, Sur devis)
  - `subscribeLeads(status: LeadStatus | 'tous', onData: (leads: Lead[]) => void, onError: (e: Error) => void): () => void` — `onSnapshot` sur `leads`, avec `where('status','==',…)` si un statut est choisi, puis `orderBy('createdAt','desc')` et `limit(200)`
  - `countNewLeads(): Promise<number>` — `getCountFromServer` avec `status == 'nouveau'`
  - `leadQuoteSummary(lead: Lead): string | null` — utilise `computeQuote` et renvoie par exemple « Établissement · 2 espaces · année : 114 800 FCFA », « Gratuit » ou « Sur devis »
  - `updateLead(input: { leadId: string; status?: LeadStatus; note?: string; convertedSchoolId?: string })` dans `callables.ts`
  - Route `/prospects` ; `?lead={id}` ouvre directement la fiche détaillée

- [ ] **Step 1: Ajouter le type et le wrapper `updateLead` dans `callables.ts`, puis écrire `leads.ts`** (conversion des `Timestamp` en `Date`).
- [ ] **Step 2: Écrire `Prospects.tsx`.**
  - Des puces de filtre (Tous + 5 statuts) et une recherche locale sur l'école et la ville, sur le modèle de `Schools.tsx`.
  - La liste montre école, ville, nom, téléphone, la date relative et un `Badge` de statut.
  - Le panneau de détail montre tous les champs et `leadQuoteSummary`. On y trouve les liens `tel:` et `https://wa.me/{numéro sans +}`, un `<select>` de statut et un champ de note, tous deux enregistrés via `updateLead`, plus le bouton « Créer l'établissement ».
  - Les erreurs passent par `classifyCallableError`. Les états vide et chargement reprennent `EmptyState` et `SkeletonList`.
- [ ] **Step 3: Câbler la navigation.**
  - `App.tsx` : ajouter la route `/prospects`.
  - `nav.tsx` : ajouter l'entrée `{ key: 'prospects', label: 'Prospects', href: '/prospects', icon: <InboxIcon /> }` entre Établissements et Profil.
  - `Layout.tsx` : ajouter le titre « Prospects ». Appeler `countNewLeads()` au montage et à chaque changement de `location.pathname`, et injecter le résultat comme `badge` de cette entrée.
- [ ] **Step 4: Conversion en école.**
  - « Créer l'établissement » appelle `navigate('/etablissements/nouveau', { state: { prefill: { name: lead.schoolName, type: lead.schoolType }, leadId: lead.id } })`.
  - Dans `NewSchool.tsx`, initialiser le formulaire en fusionnant `emptyForm` avec `location.state?.prefill`.
  - Après la création réussie d'une école ouverte avec un `leadId`, appeler `updateLead({ leadId, status: 'converti', convertedSchoolId: data.schoolId })`. En cas d'échec, afficher sur la carte de résultat la ligne d'avertissement « Le prospect n'a pas pu être marqué comme converti. » ; la création de l'école reste valide.
- [ ] **Step 5: Vérifier** — `npm install` à la racine, puis `npm run typecheck` → 0 erreur. La vérification fonctionnelle se fait en Tâche 14.
- [ ] **Step 6: Commit** — `feat(super-admin): page Prospects et conversion en établissement`

---

### Task 7: Socle de la vitrine (`site/`) — config, i18n, layout, navigation

**Files:**
- Create: `site/package.json`, `site/astro.config.mjs`, `site/tailwind.config.mjs`, `site/postcss.config.mjs`, `site/tsconfig.json`, `site/src/styles/global.css`, `site/src/config/site.ts`, `site/src/i18n/routes.ts`, `site/src/i18n/fr.ts`, `site/src/i18n/en.ts`, `site/src/i18n/index.ts`, `site/src/lib/whatsapp.ts`, `site/src/layouts/Base.astro`, `site/src/components/Logo.astro`, `site/src/components/Header.astro`, `site/src/components/Footer.astro`, `site/src/components/LangSwitch.astro`, `site/src/components/WhatsAppFab.astro`, `site/src/pages/index.astro`, `site/src/pages/en/index.astro`, `site/src/pages/404.astro`
- Test: `site/test/routes.test.ts`, `site/test/whatsapp.test.ts`
- Modify: `package.json` (racine : ajouter `"site"` aux workspaces, scripts `"dev:site"` et `"build:site": "npm run build --workspace site"`), `.claude/launch.json` (configuration `site`, port 4321)

**Interfaces:**
- Consumes: `@nova-school/ui/brand` (Tâche 5), `@nova-school/ui/tailwind-preset`.
- Produces :
  - `type Locale = 'fr' | 'en'` ; `type RouteId = 'home' | 'pedagogie' | 'finances' | 'pilotage' | 'tarifs' | 'demo' | 'demoMerci' | 'mentions' | 'confidentialite' | 'cgv'`
  - `routes: Record<RouteId, Record<Locale, string>>`, qui reprend la table de la spec §5, avec `home: { fr: '/', en: '/en' }` et `demoMerci: { fr: '/demo/merci', en: '/en/demo/thanks' }`
  - `pathFor(id: RouteId, locale: Locale): string` ; `routeIdForPath(pathname: string): RouteId | null` (ignore un `/` final et un `.html` final) ; `localeForPath(pathname: string): Locale` (vaut `'en'` seulement pour `/en` ou un chemin qui commence par `/en/`) ; `alternatePath(pathname: string, target: Locale): string` (route inconnue → `routes.home[target]`)
  - `t(locale: Locale): Dict` ; `fr.ts` exporte `fr` et `type Dict = typeof fr` ; `en.ts` exporte `en: Dict`. Cette tâche crée les sections `meta`, `nav`, `footer`, `common` (libellés des boutons), `whatsapp` et `notFound`. Les tâches suivantes ajoutent leurs sections dans les deux fichiers.
  - `site` (dans `config/site.ts`) :
    - `name: 'Novaskul'`, `url: 'https://novaskul.com'` ;
    - `whatsappNumber: '237000000000' // À REMPLACER`, `contactEmail: 'contact@novaskul.com'` ;
    - `appUrl: 'https://nova-aura.web.app'`, `testimonials: [] as Testimonial[]` ;
    - `leadEndpoint` : `import.meta.env.PUBLIC_LEAD_ENDPOINT`, sinon `http://127.0.0.1:5001/nova-aura/europe-west1/submitDemoRequest` en dev, ou `https://europe-west1-nova-aura.cloudfunctions.net/submitDemoRequest` en build ;
    - `cloudflareToken: import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN ?? ''`.
  - `whatsappUrl(number: string, text: string): string` → `https://wa.me/{chiffres seuls}?text={encodeURIComponent(text)}`
  - `Base.astro`, props `{ locale: Locale; routeId: RouteId | null; title: string; description: string; noindex?: boolean; jsonLd?: object[] }`.
    - Il fixe `<html lang>`, les balises title et description, et le lien `canonical`.
    - Il ajoute `hreflang` fr, en et `x-default` (= fr) quand `routeId` n'est pas `null`.
    - Il ajoute Open Graph et Twitter (`/og.png`), et `robots noindex` si `noindex`.
    - Il insère le JSON-LD `Organization` sur toutes les pages, plus celui reçu en props.
    - Il charge les favicons (Tâche 8) et précharge la police (`@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url`).
    - Il contient Header, `<slot />`, Footer et WhatsAppFab.

- [ ] **Step 1: Créer le squelette Astro.**
  - `package.json` : nom `site`, scripts `dev` (`astro dev`), `build` (`astro check && astro build`), `preview`, `test` (`vitest run`) ; dépendances `astro` 7.3.5, `@fontsource-variable/inter` 5.3.0, `@nova-school/pricing` `*`, `@nova-school/ui` `*` ; devDependencies `@astrojs/check` 0.9.10, `typescript` ^5.5.4, `vitest` 5.0.3, et `tailwindcss`, `postcss`, `autoprefixer` aux versions de `super-admin`.
  - `astro.config.mjs` : `site: 'https://novaskul.com'`, `output: 'static'`, `trailingSlash: 'never'`, `build: { format: 'file' }`.
  - `tsconfig.json` étend `astro/tsconfigs/strict`, avec `"allowImportingTsExtensions": true` explicite (le module `brand` importe avec l'extension `.ts`).
  - `tailwind.config.mjs` : `presets: [preset]`, `content: ['./src/**/*.{astro,ts}']`.
  - `global.css` : `@tailwind` ×3, `@import '@fontsource-variable/inter'`, `font-family: 'Inter Variable', …`, et focus visible en `jade-600`. Dans `@layer components` : `.btn-primary` (`bg-jade-700 hover:bg-jade-800 text-white`, `min-h-touch`, `rounded-lg`, `px-5`, `font-medium`) et `.btn-secondary` (fond blanc, bordure `neutral-300`, texte `neutral-900`, survol `neutral-50`). Toute la vitrine utilise ces deux classes.
  - Puis `npm install` à la racine.
- [ ] **Step 2: Écrire les tests qui échouent :**

```ts
// routes.test.ts
for (const [id, fr, en] of [['home','/','/en'], ['pedagogie','/espaces/pedagogie','/en/spaces/academics'],
  ['finances','/espaces/finances','/en/spaces/finance'], ['pilotage','/espaces/pilotage','/en/spaces/insights'],
  ['tarifs','/tarifs','/en/pricing'], ['demo','/demo','/en/demo'], ['demoMerci','/demo/merci','/en/demo/thanks'],
  ['mentions','/mentions-legales','/en/legal-notice'], ['confidentialite','/confidentialite','/en/privacy'], ['cgv','/cgv','/en/terms']])
  { expect(pathFor(id, 'fr')).toBe(fr); expect(pathFor(id, 'en')).toBe(en); }
expect(alternatePath('/tarifs', 'en')).toBe('/en/pricing');
expect(alternatePath('/en/pricing', 'fr')).toBe('/tarifs');
expect(alternatePath('/tarifs/', 'en')).toBe('/en/pricing');
expect(alternatePath('/tarifs.html', 'en')).toBe('/en/pricing');
expect(alternatePath('/foo', 'en')).toBe('/en');
expect(alternatePath('/en/foo', 'fr')).toBe('/');
expect(localeForPath('/en')).toBe('en'); expect(localeForPath('/en/pricing')).toBe('en');
expect(localeForPath('/enseignants')).toBe('fr'); expect(localeForPath('/')).toBe('fr');
// whatsapp.test.ts
expect(whatsappUrl('+237 600 000 000', 'Bonjour é')).toBe('https://wa.me/237600000000?text=Bonjour%20%C3%A9');
```

- [ ] **Step 3: Lancer pour vérifier l'échec** — `npm test --workspace site` → FAIL.
- [ ] **Step 4: Implémenter `routes.ts`, `whatsapp.ts`, les dictionnaires initiaux et les composants de layout.**
  - Header : sticky, fond blanc. Le logo est rendu par `Logo.astro` : icône `logoIconSvg` plus le texte « nova » en `#0F2A1E` et « skul » en `jade-600`, Inter 500, interlettrage −0,5 px. Les liens Espaces (`/#espaces`), Tarifs, FAQ (`/#faq`), puis `LangSwitch` (lien `alternatePath`), « Se connecter » (`site.appUrl`) et le bouton « Demander une démo ». Sur mobile, un menu plein écran (bouton hamburger avec `aria-expanded`, script vanilla).
  - Footer : WhatsApp, e-mail, liens légaux, langue.
  - `WhatsAppFab` : visible seulement sous `lg`, en bas à droite. Son message est `dict.whatsapp.defaultMessage`, qui vaut en FR « Bonjour, je souhaite une démo de Novaskul pour mon établissement. »
  - `index.astro` et `en/index.astro` affichent un titre provisoire (remplacé en Tâche 9). `404.astro` est en FR, avec un lien vers l'accueil EN.
- [ ] **Step 5: Vérifier** — `npm test --workspace site` → PASS ; `npm run build:site` → `astro check` 0 erreur et build réussi ; `preview_start` `site` → l'en-tête s'affiche en FR sur `/` et en EN sur `/en`, et LangSwitch bascule entre les deux.
- [ ] **Step 6: Commit** — `feat(site): socle Astro FR/EN, routes traduites et layout`

---

### Task 8: Favicons et image Open Graph

**Files:**
- Create: `site/scripts/generate-icons.mjs`, `site/public/favicon.svg`, `site/public/favicon-32.png`, `site/public/apple-touch-icon.png`, `site/public/icon-512.png`, `site/public/og.png`, `site/public/site.webmanifest`
- Modify: `site/package.json` (script `"icons": "node scripts/generate-icons.mjs"`)

**Interfaces:**
- Consumes: `logoIconSvg` en important directement `../../packages/ui/src/brand/logo.ts` (Node 26 retire les types tout seul) ; `sharp` (fourni par Astro 7).
- Produces: les fichiers de `public/` que `Base.astro` (Tâche 7) référence.

- [ ] **Step 1: Écrire le script.**
  - `favicon.svg` = `logoIconSvg({ size: 56 })`.
  - Les PNG 32, 180 et 512 sont produits par `sharp(Buffer.from(svg)).resize(n).png()`.
  - `og.png` fait 1200×630 sur fond blanc : icône de 200 px, « novaskul » en 96 px (`font-family="Inter, Segoe UI, Arial, sans-serif"`), sous-titre FR « Gérez toute votre école. Ou juste les bulletins. » en `neutral-600`.
  - Le manifeste contient `name` et `short_name` « Novaskul », `theme_color` `#12B76A`, et les icônes 180 et 512.
- [ ] **Step 2: Lancer** — `npm run icons --workspace site` → 6 fichiers créés ; ouvrir `og.png` et `icon-512.png` avec l'outil Read pour vérifier visuellement le rendu (étoile en haut à droite, trois carrés jade, texte lisible).
- [ ] **Step 3: Commit** — `feat(site): favicons et image de partage générés depuis le logo`

---

### Task 9: Page d'accueil

**Files:**
- Create: `site/src/components/home/Hero.astro`, `TrustBand.astro`, `BeforeAfter.astro`, `Espaces.astro`, `Features.astro`, `HowItWorks.astro`, `PricingPreview.astro`, `Security.astro`, `Testimonials.astro`, `Faq.astro`, `FinalCta.astro`, `site/src/components/HomePage.astro`, `site/src/lib/jsonld.ts`
- Test: `site/test/jsonld.test.ts`
- Modify: `site/src/pages/index.astro`, `site/src/pages/en/index.astro`, `site/src/i18n/fr.ts`, `site/src/i18n/en.ts` (section `home`)

**Interfaces:**
- Consumes: `defaultPricing`, `startingPrice`, `tierForStudents` (Tâche 1) ; `Base`, `t`, `pathFor` (Tâche 7).
- Produces :
  - `organizationJsonLd(): object` ; `softwareApplicationJsonLd(locale: Locale): object` (une `offers` par palier avec prix : `decouverte` à 0, puis `startingPrice` de chaque palier payant, devise `XAF`) ; `faqJsonLd(items: { q: string; a: string }[]): object`
  - `HomePage.astro`, props `{ locale: Locale }`. `FinalCta` affiche pour l'instant deux boutons vers `/demo`. La Tâche 12 y insère le formulaire.

- [ ] **Step 1: Écrire les tests qui échouent** (`jsonld.test.ts`) :

```ts
const app = softwareApplicationJsonLd('fr');
expect(app['@type']).toBe('SoftwareApplication');
expect(app.offers.map((o) => o.price)).toEqual([0, 10000, 20000, 35000]);
expect(app.offers.every((o) => o.priceCurrency === 'XAF')).toBe(true);
expect(faqJsonLd([{ q: 'Q1', a: 'A1' }]).mainEntity[0]).toEqual(
  { '@type': 'Question', name: 'Q1', acceptedAnswer: { '@type': 'Answer', text: 'A1' } });
expect(organizationJsonLd()).toMatchObject({ '@type': 'Organization', name: 'Novaskul', url: 'https://novaskul.com' });
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `npm test --workspace site` → FAIL sur `jsonld.test.ts`.
- [ ] **Step 3: Implémenter `jsonld.ts`, puis les sections dans l'ordre de la spec §5**, avec les textes exacts suivants (FR, et leur traduction EN dans `en.ts`) :
  - Héros :
    - H1 « Gérez toute votre école. Ou juste les bulletins. », en 56 px sur desktop et 36 px sur mobile, poids 600, interlettrage serré ;
    - sous-titre « Activez seulement les espaces dont vous avez besoin : Pédagogie, Finances, Pilotage. Tout reste connecté. » ;
    - badge « Gratuit jusqu'à 50 élèves » ;
    - boutons « Demander une démo » (principal, vers `/demo`) et « Voir les tarifs » (secondaire, vers `/tarifs`).
    - La maquette est en CSS : un cadre de navigateur avec 4 tuiles (Mon école, Pédagogie, Finances, Pilotage) qui apparaissent l'une après l'autre en fondu ; aucune animation sous `prefers-reduced-motion`.
  - TrustBand : « MINESEC · MINEDUB · Bilingue FR/EN · MTN MoMo · Orange Money ». Les deux derniers éléments portent `// À VALIDER : seulement quand le paiement Freemopay est en ligne`.
  - Espaces : titre « Prenez seulement ce qu'il vous faut, tout reste connecté », socle plus 3 cartes, chacune avec un lien vers sa page espace.
  - BeforeAfter : 4 paires (bulletins, caisse, inscriptions, fiches de notes). Tout chiffre de durée porte `// À VALIDER`.
  - Features : uniquement des lignes « disponibles » de la table de vérité (Tâche 10). On écrit « suivi des impayés », pas « relances automatiques ».
  - Les sections Comment ça marche, PricingPreview (« dès {startingPrice} FCFA / trimestre » par palier, mention « hors frais de transaction Mobile Money »), Security et FAQ sont rédigées selon ces règles. La FAQ compte au moins 6 questions (gratuit < 50 élèves, choisir un seul espace, bilingue, sécurité des données, mobile, comment démarrer), en accordéon `<details>`/`<summary>` sans JavaScript, avec l'ancre `id="faq"`. Espaces porte l'ancre `id="espaces"`.
  - `Testimonials` ne s'affiche que si `site.testimonials.length > 0`.
  - La page reçoit en `jsonLd` `[softwareApplicationJsonLd(locale), faqJsonLd(dict.home.faq.items)]`.
- [ ] **Step 4: Vérifier** — `npm test --workspace site` → PASS ; `npm run build:site` → OK. Dans le navigateur intégré (`preview_start` `site`), faire une capture d'écran de l'accueil FR en desktop et en `resize_window` mobile (375 px) : aucun défilement horizontal, menu mobile fonctionnel, puis la même chose sur `/en`.
- [ ] **Step 5: Commit** — `feat(site): page d'accueil FR/EN`

---

### Task 10: Pages espaces et pages légales

**Files:**
- Create: `site/src/components/EspacePage.astro`, `site/src/components/LegalPage.astro`, `site/src/pages/espaces/pedagogie.astro`, `site/src/pages/espaces/finances.astro`, `site/src/pages/espaces/pilotage.astro`, `site/src/pages/en/spaces/academics.astro`, `site/src/pages/en/spaces/finance.astro`, `site/src/pages/en/spaces/insights.astro`, `site/src/pages/mentions-legales.astro`, `site/src/pages/confidentialite.astro`, `site/src/pages/cgv.astro`, `site/src/pages/en/legal-notice.astro`, `site/src/pages/en/privacy.astro`, `site/src/pages/en/terms.astro`
- Modify: `site/src/i18n/fr.ts`, `site/src/i18n/en.ts` (sections `espaces` et `legal`)

**Interfaces:**
- Consumes: `Base`, `t`, `pathFor` (Tâche 7).
- Produces: `EspacePage.astro`, props `{ locale: Locale; espace: 'pedagogie' | 'finances' | 'pilotage' }` ; `dict.espaces[espace] = { name, tagline, seoTitle, seoDescription, features: { title: string; text: string; status: 'disponible' | 'bientot' }[] }` ; `LegalPage.astro`, props `{ locale: Locale; page: 'mentions' | 'confidentialite' | 'cgv' }`.

**Table de vérité** (une fonctionnalité n'est `disponible` que si elle existe dans le code) :

| Espace | `disponible` (fonction existante) | `bientot` |
|---|---|---|
| Socle (sur chaque page espace, encart « Inclus ») | inscription par photo des pièces (`extractRegistrationDocument`), matricule automatique, reçu d'inscription (`generateRegistrationReceipt`), classes et matières, comptes enseignants avec affectations | — |
| Pédagogie / Academics | saisie des notes, scanner IA des fiches (`processScannedGradeSheet`), fiches vierges avec QR (`generateEmptyGradeSheet`), corrections de notes validées par l'admin, bulletins PDF primaire et secondaire bilingues (`generateBulletinPDF`), QR de vérification publique (`verifyBulletin`), paramétrage du bulletin | — |
| Finances / Finance | frais de scolarité par classe (`setClassTuition`), encaissements avec reçu (`recordPayment`), relevé par élève (`getStudentStatement`), suivi des impayés (`listOverdueStudents`), écritures comptables (`addAccountingEntry`), salaires (`setStaffSalary`, `recordSalaryPayment`), rapport financier (`generateFinancialReport`) | — |
| Pilotage / Insights | effectifs et quota en temps réel, résultats de classe (moyennes, rangs : `computeClassResults`), vue des impayés | tendances d'une année sur l'autre, statistiques comparées par classe et matière, tableaux de bord personnalisés |

- [ ] **Step 1: Écrire `EspacePage.astro`.**
  - En haut, nom et accroche de l'espace avec le bouton « Demander une démo ».
  - Une grille des fonctionnalités ; celles en `bientot` portent un badge « Bientôt » / « Coming soon ».
  - L'encart « Inclus dans tous les espaces » présente le socle, suivi de l'encart « Connecté aux autres espaces » avec des liens vers les deux autres pages.
  - Un appel à l'action final.
  - Puis écrire les 6 pages d'une ligne (`<EspacePage locale="…" espace="…" />`).
- [ ] **Step 2: Écrire `LegalPage.astro` et les 6 pages légales.**
  - Mentions légales : éditeur, hébergeur (Google Firebase Hosting), contact. Tout champ d'identité légale inconnu est écrit `[À COMPLÉTER : raison sociale]`, `[À COMPLÉTER : RCCM]`, `[À COMPLÉTER : NIU]`, `[À COMPLÉTER : adresse]`.
  - Confidentialité : données collectées par le formulaire (liste de la spec §7.1), finalité (rappel commercial), base légale (consentement), conservation (12 mois sans suite), droits d'accès et d'effacement via `site.contactEmail`, sous-traitants (Google Cloud, Resend, Cloudflare), aucun cookie.
  - CGV : modèle de vente d'abonnement par palier et par espace, durée trimestre ou année, renouvellement manuel, prix en FCFA hors frais de transaction.
  - Chaque dictionnaire légal commence par le commentaire `// À VALIDER : relecture juridique avant mise en ligne`.
- [ ] **Step 3: Vérifier** — `npm run build:site` → OK, 12 pages produites (`ls site/dist/espaces site/dist/en/spaces`) ; capture d'écran de `/espaces/pilotage` montrant les badges « Bientôt ».
- [ ] **Step 4: Commit** — `feat(site): pages espaces et pages légales FR/EN`

---

### Task 11: Page tarifs et calculateur

**Files:**
- Create: `site/src/lib/calculator.ts`, `site/src/components/pricing/PricingGrid.astro`, `site/src/components/pricing/PricingCalculator.astro`, `site/src/pages/tarifs.astro`, `site/src/pages/en/pricing.astro`
- Test: `site/test/calculator.test.ts`
- Modify: `site/src/i18n/fr.ts`, `site/src/i18n/en.ts` (section `pricing`)

**Interfaces:**
- Consumes: `computeQuote`, `tierForStudents`, `defaultPricing`, `ESPACES`, `startingPrice` (Tâche 1) ; `pathFor` (Tâche 7).
- Produces :
  - `parseStudents(raw: string): number | null` : retire espaces, espaces insécables (U+00A0, U+202F) ; entier de 1 à 100 000, sinon `null`
  - `formatXaf(amount: number, locale: Locale): string` : `Intl.NumberFormat` (`fr-FR` / `en-US`) + `' FCFA'`
  - `demoUrlFromQuote(locale: Locale, q: { students: number; espaces: EspaceId[]; period: Period }): string` : `pathFor('demo', locale)` + `?eleves=…&espaces=…&periode=…` (`URLSearchParams`, espaces dans l'ordre canonique). Ces noms de paramètres valent pour les deux langues.

- [ ] **Step 1: Écrire les tests qui échouent :**

```ts
it.each([['420',420], [' 1 200 ',1200], ['1 200',1200], ['100000',100000]])('parse %j', (r, n) => expect(parseStudents(r)).toBe(n));
it.each(['', '0', '-3', '12.5', 'abc', '100001'])('rejette %j', (r) => expect(parseStudents(r)).toBeNull());
expect(formatXaf(112200, 'fr').replace(/\s/g, ' ')).toBe('112 200 FCFA');
expect(formatXaf(112200, 'en')).toBe('112,200 FCFA');
expect(demoUrlFromQuote('fr', { students: 420, espaces: ['finances', 'pedagogie'], period: 'annee' }))
  .toBe('/demo?eleves=420&espaces=pedagogie%2Cfinances&periode=annee');
expect(demoUrlFromQuote('en', { students: 420, espaces: ['pilotage'], period: 'trimestre' }))
  .toBe('/en/demo?eleves=420&espaces=pilotage&periode=trimestre');
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `npm test --workspace site` → FAIL sur `calculator.test.ts`.
- [ ] **Step 3: Implémenter `calculator.ts`, `PricingGrid` et `PricingCalculator`.**
  - `PricingGrid` est un tableau statique des 5 paliers × 3 espaces construit à partir de `defaultPricing`, avec « Gratuit » et « Sur devis ». Il reste visible même sans JavaScript.
  - `PricingCalculator` est un formulaire dont le `<script>` importe `calculator.ts` et `@nova-school/pricing` :
    - champ « Nombre d'élèves » (valeur initiale 120, avec le palier déduit affiché à côté) ;
    - 3 cases d'espaces (Pédagogie cochée au départ) et une bascule « Trimestre | Année −15 % » ;
    - un total mis à jour en direct (`aria-live="polite"`), « Vous économisez {montant} » quand les économies sont supérieures à 0, et la mention « hors frais de transaction Mobile Money » ;
    - le bouton « Demander une démo avec cette offre », dont le lien vient de `demoUrlFromQuote`.
  - Comportement dans les cas particuliers :
    - si `parseStudents` renvoie `null`, afficher « Indiquez un nombre d'élèves entre 1 et 100 000 » et masquer le total ;
    - décocher la dernière case est annulé, avec le message « Choisissez au moins un espace » ;
    - le palier gratuit affiche « Gratuit », avec l'explication « jusqu'à 50 élèves, les 3 espaces inclus » ;
    - au-delà de 2 000 élèves, afficher « Sur devis » et le bouton de démo.
  - Les pages `tarifs.astro` et `en/pricing.astro` reçoivent `jsonLd: [softwareApplicationJsonLd(locale)]`.
- [ ] **Step 4: Vérifier** — `npm test --workspace site` → PASS ; dans le navigateur intégré sur `/tarifs`, saisir 120 élèves, cocher les 3 espaces et choisir Année : le total affiché est **112 200 FCFA** et les économies **52 800 FCFA**. Saisir « abc » doit afficher l'indication. Faire une capture d'écran.
- [ ] **Step 5: Commit** — `feat(site): page tarifs et calculateur de devis`

---

### Task 12: Formulaire de démo et pages de remerciement

**Files:**
- Create: `site/src/lib/leadForm.ts`, `site/src/components/DemoForm.astro`, `site/src/pages/demo.astro`, `site/src/pages/en/demo.astro`, `site/src/pages/demo/merci.astro`, `site/src/pages/en/demo/thanks.astro`
- Test: `site/test/leadForm.test.ts`
- Modify: `site/src/components/home/FinalCta.astro` (inclure `DemoForm`), `site/src/i18n/fr.ts`, `site/src/i18n/en.ts` (section `form`)

**Interfaces:**
- Consumes: `site.leadEndpoint`, `whatsappUrl`, `pathFor` (Tâche 7) ; contrat HTTP de `submitDemoRequest` (Tâche 3) ; `ESPACES` (Tâche 1).
- Produces :
  - `type StudentRange = '0-50' | '51-300' | '301-800' | '801-2000' | '2000+'` ; `interface LeadFormValues { fullName; role; schoolName; city; schoolType; studentRange; interests: EspaceId[]; phone; email; message; consent: boolean; website }`
  - `normalizePhone(raw: string): string | null` (mêmes règles que la Tâche 2)
  - `validateLeadForm(v: LeadFormValues): Record<string, 'required' | 'too_short' | 'too_long' | 'invalid'>` (mêmes limites que la Tâche 2)
  - `buildLeadPayload(v: LeadFormValues, ctx: { locale: Locale; sourcePage: string; renderedAt: number; requestId: string; quote: { students: number; espaces: EspaceId[]; period: Period } | null }): object`
  - `parseQuoteParams(search: string): Partial<{ students: number; espaces: EspaceId[]; period: Period }>`
  - `studentRangeFromCount(n: number): StudentRange`

- [ ] **Step 1: Écrire les tests qui échouent :**

```ts
// normalizePhone : le même tableau de 9 cas que la Tâche 2 (copié tel quel)
// validValues : formulaire complet et valide, avec les mêmes valeurs que valid() en Tâche 2 (consent: true, website: '')
const empty = { fullName:'', role:'', schoolName:'', city:'', schoolType:'', studentRange:'', interests:[], phone:'',
  email:'', message:'', consent:false, website:'' };
expect(validateLeadForm(empty)).toEqual({ fullName:'required', role:'required', schoolName:'required', city:'required',
  schoolType:'required', studentRange:'required', phone:'required', consent:'required' });
expect(validateLeadForm({ ...validValues, phone: '12345' })).toEqual({ phone: 'invalid' });
const p = buildLeadPayload(validValues, { locale:'en', sourcePage:'/en/pricing', renderedAt: 1, requestId: 'id-1', quote: null });
expect(p).toMatchObject({ requestId:'id-1', renderedAt:1, website:'', locale:'en', sourcePage:'/en/pricing', quote:null, consent:true });
expect(parseQuoteParams('?eleves=420&espaces=pedagogie,finances&periode=annee'))
  .toEqual({ students: 420, espaces: ['pedagogie', 'finances'], period: 'annee' });
expect(parseQuoteParams('?eleves=abc&espaces=compta&periode=mois')).toEqual({});
it.each([[50,'0-50'],[51,'51-300'],[300,'51-300'],[800,'301-800'],[2000,'801-2000'],[2001,'2000+']])(
  '%i → %s', (n, r) => expect(studentRangeFromCount(n)).toBe(r));
```

- [ ] **Step 2: Lancer pour vérifier l'échec** — `npm test --workspace site` → FAIL sur `leadForm.test.ts`.
- [ ] **Step 3: Implémenter `leadForm.ts`.**
- [ ] **Step 4: Écrire `DemoForm.astro`, avec un `<script>` vanilla.**
  - Champs et options de la spec §7.1, chacun avec un `<label>` explicite. Le champ piège `website` est masqué visuellement et porte `tabindex="-1"` et `autocomplete="off"`.
  - Au chargement du script : `renderedAt = Date.now()` et `requestId = crypto.randomUUID()`. Si l'URL contient des paramètres de devis, `parseQuoteParams` pré-remplit `interests` et `studentRange` et garde le `quote`.
  - À l'envoi :
    - `validateLeadForm`. En cas d'erreur, le message s'affiche sous le champ (`dict.form.errors[code]`) et le focus va au premier champ en erreur.
    - Sinon, le bouton est désactivé pendant l'envoi et le formulaire fait un `fetch` POST JSON de `buildLeadPayload(...)` vers `site.leadEndpoint`.
  - Réponses :
    - `201` → `location.assign(pathFor('demoMerci', locale))` ;
    - `400` → les `fields` renvoyés par le serveur s'affichent sous les champs ;
    - `429` → « Trop de demandes envoyées. Réessayez plus tard ou écrivez-nous sur WhatsApp. » ;
    - erreur réseau ou autre statut → les saisies sont conservées, avec un message et un bouton WhatsApp dont le texte reprend `dict.whatsapp.defaultMessage` et le nom de l'école saisi. Un nouvel essai réutilise le même `requestId`.
- [ ] **Step 5: Pages.**
  - `demo.astro` et `en/demo.astro` affichent le formulaire et un bouton WhatsApp à côté.
  - `demo/merci.astro` et `en/demo/thanks.astro` (`noindex`) affichent « Merci, nous vous rappelons sous 24 h ouvrées. », un bouton WhatsApp et un lien vers l'accueil.
  - `FinalCta` inclut `DemoForm`.
- [ ] **Step 6: Vérifier** — `npm test --workspace site` → PASS ; `npm run build:site` → OK ; dans le navigateur intégré, envoyer le formulaire vide → 8 erreurs affichées, focus sur « Nom ». L'envoi réel est testé en Tâche 14.
- [ ] **Step 7: Commit** — `feat(site): formulaire de démo et pages de remerciement`

---

### Task 13: Sitemap, robots, analytics, hébergement, contrôle avant lancement, README

**Files:**
- Create: `site/src/lib/sitemap.ts`, `site/src/pages/sitemap.xml.ts`, `site/public/robots.txt`, `site/scripts/copy-to-hosting.mjs`, `site/scripts/check-launch.mjs`, `site/README.md`
- Test: `site/test/sitemap.test.ts`
- Modify: `site/src/layouts/Base.astro` (script Cloudflare), `backend/firebase.json`, `backend/.firebaserc`, `package.json` (racine), `site/package.json`, `backend/README.md`

**Interfaces:**
- Consumes: `routes`, `pathFor` (Tâche 7).
- Produces : `buildSitemap(siteUrl: string): string` ; endpoint `GET /sitemap.xml` ; cible d'hébergement `site`.

- [ ] **Step 1: Écrire le test qui échoue** (`sitemap.test.ts`) :

```ts
const xml = buildSitemap('https://novaskul.com');
expect(xml.match(/<url>/g)).toHaveLength(18);                                  // 9 routes × 2 langues, sans demoMerci
expect(xml).toContain('<loc>https://novaskul.com/en/pricing</loc>');
expect(xml).toContain('hreflang="x-default" href="https://novaskul.com/tarifs"');
expect(xml).not.toMatch(/merci|thanks/);
expect(xml.match(/<xhtml:link /g)).toHaveLength(54);                            // 3 alternates par URL
```

- [ ] **Step 2: Lancer pour vérifier l'échec, puis implémenter** `sitemap.ts` (namespace `xmlns:xhtml="http://www.w3.org/1999/xhtml"`) et l'endpoint `sitemap.xml.ts` (`import.meta.env.SITE`). `robots.txt` contient `User-agent: *`, `Allow: /` et `Sitemap: https://novaskul.com/sitemap.xml`.
- [ ] **Step 3: Analytics.** Dans `Base.astro`, si `site.cloudflareToken` n'est pas vide, ajouter `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon={JSON.stringify({ token })}></script>`.
- [ ] **Step 4: Hébergement.**
  - Dans `backend/firebase.json`, ajouter la cible `{ "target": "site", "public": "hosting/site", "cleanUrls": true, "trailingSlash": false, "ignore": [...] }`, avec les en-têtes, dans cet ordre (la dernière règle correspondante l'emporte) : `**` → `Cache-Control: no-cache`, puis `/_astro/**` → `Cache-Control: public, max-age=31536000, immutable`. Un glob `**/*.html` ne conviendrait pas : avec `cleanUrls`, les visiteurs demandent `/tarifs`, jamais `tarifs.html`.
  - Dans `backend/.firebaserc`, ajouter `"site": ["novaskul"]`.
  - `copy-to-hosting.mjs` fait `fs.rmSync` puis `fs.cpSync` de `site/dist` vers `backend/hosting/site`.
  - Le script racine devient `"build:site": "npm run build --workspace site && node site/scripts/copy-to-hosting.mjs"`.
- [ ] **Step 5: Contrôle avant lancement.** `check-launch.mjs` (script `"check:launch"` dans `site/package.json`) parcourt `site/src/**/*.ts` et `site/src/**/*.astro` à la recherche de `À VALIDER`, `À COMPLÉTER` et `237000000000`. Il affiche chaque occurrence sous la forme `fichier:ligne` et se termine avec le code 1 s'il en trouve, 0 sinon.
- [ ] **Step 6: README `site/README.md`.** Il couvre :
  - le développement (`npm run dev:site`, avec les émulateurs pour le formulaire) et le build ;
  - la création du site Hosting (`firebase hosting:sites:create novaskul`, ou `novaskul-site` si le nom est pris, en mettant `.firebaserc` à jour), puis `firebase deploy --only hosting:site` depuis `backend/` ;
  - le branchement de `novaskul.com` et `www` (console Firebase > Hosting > Ajouter un domaine personnalisé > enregistrements DNS chez le registrar), puis plus tard `app.` → cible `admin-school` et `admin.` → cible `super-admin` ;
  - les secrets (`firebase functions:secrets:set RESEND_API_KEY` et `LEAD_HASH_SALT`), `functions/.env` (`NOTIFY_EMAIL`, qui **doit être l'adresse du compte Resend tant que le domaine n'est pas vérifié** car l'expéditeur de test ne délivre qu'à elle, ainsi que `NOTIFY_FROM`, `SITE_ORIGINS` et `SUPERADMIN_URL`) ;
  - l'activation du TTL `rateLimits.expiresAt` ;
  - la liste de la spec §12 et `npm run check:launch --workspace site`.
  - Ajouter aussi un renvoi vers ce README dans `backend/README.md`.
- [ ] **Step 7: Vérifier** — `npm test --workspace site` → PASS ; `npm run build:site` → `backend/hosting/site/index.html`, `en.html`, `tarifs.html`, `sitemap.xml` et `404.html` présents ; `npm run check:launch --workspace site` → code 1, avec la liste attendue (numéro WhatsApp, chiffres, mentions légales, MoMo).
- [ ] **Step 8: Commit** — `feat(site): sitemap, hébergement Firebase, analytics et contrôle avant lancement`

---

### Task 14: Vérification de bout en bout

**Files:** aucun nouveau fichier. Corriger dans les fichiers des tâches concernées tout écart constaté, chaque correction avec son propre commit `fix(...)`.

- [ ] **Step 1: Préparer les émulateurs.**
  - `cd backend/functions && npm install`.
  - Créer `functions/.secret.local` (`RESEND_API_KEY=…`, `LEAD_HASH_SALT=` une valeur aléatoire) et `functions/.env.local` (`NOTIFY_EMAIL=` l'adresse du compte Resend). Ces deux fichiers sont déjà ignorés par git.
  - Lancer `firebase emulators:start --only functions,firestore,auth` depuis `backend/`, en arrière-plan.
  - Dans l'interface de l'émulateur Auth, créer un utilisateur de test `superadmin@novaskul.test` avec les claims `{"role":"superadmin"}`.
- [ ] **Step 2: Envoi depuis la vitrine.**
  - Ouvrir `preview_start` `site`, aller sur `/tarifs`, puis cliquer « Demander une démo avec cette offre ». Le formulaire doit être pré-rempli.
  - L'envoyer : on arrive sur `/demo/merci`. Un document `/leads/{requestId}` existe dans l'émulateur Firestore, avec `status: 'nouveau'`, un `quote` et `notifiedAt` renseigné. L'e-mail arrive dans la boîte du compte Resend, avec les accents corrects et le lien `/prospects?lead=…`.
  - Refaire l'envoi en anglais depuis `/en/demo`.
- [ ] **Step 3: Cas d'erreur.**
  - 6 POST valides avec des `requestId` différents (`curl` avec `-H "Origin: http://localhost:4321"`) : le 6ᵉ répond `429`.
  - Un POST avec l'origine `https://evil.com` répond `403`.
  - Rejouer le même `requestId` donne `201` sans second document ni second e-mail.
  - Couper l'émulateur des functions puis envoyer le formulaire : le message d'erreur et le bouton WhatsApp s'affichent, et les saisies sont conservées.
- [ ] **Step 4: Super-admin.**
  - `preview_start` `super-admin`, connexion avec le compte de test : le badge « Prospects » indique le nombre de demandes `nouveau`.
  - Le filtre et la recherche fonctionnent, et `?lead=` ouvre la bonne fiche.
  - Ajouter une note et passer le statut à « Contacté ».
  - « Créer l'établissement » ouvre le formulaire pré-rempli ; une fois l'école créée, la demande passe à « Converti ».
- [ ] **Step 5: Qualité.**
  - Lancer `npm run build --workspace site && npm run preview --workspace site` en arrière-plan.
  - Lancer `npx lighthouse@13.5.0 http://localhost:4321/ --form-factor=mobile --screenEmulation.mobile --output=json --output-path=<scratchpad>/lh-home.json --chrome-flags="--headless"`, puis faire de même sur `/tarifs`, `/en` et `/espaces/pedagogie` : chaque catégorie doit atteindre au moins 0,95.
  - L'accueil doit faire moins de 300 Ko transférés (`total-byte-weight` du rapport).
  - Les liens WhatsApp contiennent le numéro configuré et le message de la bonne langue.
- [ ] **Step 6: Tests et types complets** — `npm test` et `npm run typecheck` à la racine, plus `node --test test/` dans `backend/functions` : tout PASS.
- [ ] **Step 7: Rapport** — lister les écarts corrigés, les scores Lighthouse, et la sortie de `check:launch` (ce qui reste à fournir par le propriétaire avant la mise en ligne).

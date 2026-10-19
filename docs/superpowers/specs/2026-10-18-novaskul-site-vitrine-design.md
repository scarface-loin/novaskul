# Novaskul — site vitrine (sous-projet 1) — design

Date : 2026-10-18 · Statut : design validé section par section en brainstorming, en attente de
relecture de cette spec.

Contexte et décisions transverses : `2026-10-18-novaskul-saas-vision.md` (à lire d'abord).

## 1. Objectif et critères de réussite

Un site public `novaskul.com`, bilingue FR/EN, au design soigné, qui présente Novaskul et pousse
le visiteur (fondateur, directeur, censeur ou économe d'établissement, souvent sur mobile) à
**demander une démo** — formulaire ou WhatsApp. Les demandes arrivent dans une page
« Prospects » du super-admin et déclenchent un e-mail au propriétaire.

Le sous-projet est terminé quand :

1. `npm run build:site` produit un site statique complet, FR et EN, sans erreur `astro check`.
2. Lighthouse mobile ≥ 95 dans les 4 catégories sur l'accueil et `/tarifs` ; accueil < 300 Ko
   transférés (hors analytics).
3. Une demande envoyée depuis la vitrine (émulateurs Firebase) est enregistrée dans `/leads`,
   apparaît dans la page Prospects du super-admin, et un e-mail de notification est reçu.
4. Les liens WhatsApp ouvrent le bon numéro avec un message pré-rempli dans la bonne langue.
5. Le calculateur de `/tarifs` donne les montants prévus par les tests de `packages/pricing`.
6. Le README explique le déploiement et le branchement du domaine pas à pas.

## 2. Hors périmètre

Paiement en ligne (Freemopay), auto-inscription des écoles, licences et verrouillage des espaces,
refonte des applications et passage des apps au jade, blog, témoignages (tant qu'il n'en existe
pas de vrais, avec accord écrit des écoles concernées).

## 3. Identité visuelle

**Direction** : claire et premium — fond blanc et `neutral-50`, grands titres, beaucoup d'espace,
une couleur d'accent, aucun effet décoratif gratuit.

**Gamme `jade`** (nouvelle, ajoutée au preset Tailwind de `packages/ui`) :

| Stop | 25 | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Hex | `#F6FEF9` | `#ECFDF3` | `#D1FADF` | `#A6F4C5` | `#6CE9A6` | `#32D583` | `#12B76A` | `#039855` | `#027A48` | `#05603A` | `#054F31` |

- `jade-500` `#12B76A` : couleur de marque (logo, illustrations, accents graphiques).
- **Boutons principaux : fond `jade-700` `#027A48`, survol `jade-800`, texte blanc** (contraste
  5,4:1, conforme WCAG AA). Le `#039855` montré en maquette ne donne que 3,7:1 avec du texte
  blanc de 15 px : il est réservé aux grands textes, icônes et bordures.
- Étoile : `star` `#F5B700` (décorative uniquement, jamais porteuse d'information).
- Texte : `neutral-900` / `neutral-600` du preset existant. Titre de marque : `#0F2A1E`.

**Logo « espaces modulaires »** : composant `NovaskulLogo` (SVG inline) dans `packages/ui`,
variantes `full` (icône + wordmark) et `icon` ; viewBox 56×56 : carré haut-gauche `jade-500`,
bas-gauche `jade-600`, bas-droite `jade-300` (24×24, rayon 7, espacement 4), étoile à 4 branches
`star` dans le quart haut-droit. Wordmark « nova » `#0F2A1E` + « skul » `jade-600`, Inter 500,
interlettrage −0,5 px. Favicons générés depuis la variante `icon` (SVG + PNG 32/180/512, image
Open Graph 1200×630).

**Couleurs des applications inchangées dans ce sous-projet** : `brand` reste indigo dans
`admin-school` et `super-admin` ; seule la vitrine mappe son accent sur `jade`. La bascule des
apps (et la distinction vert de marque / vert « succès ») appartient au sous-projet 3.

**Typographie** : Inter variable auto-hébergée (sous-ensemble latin), échelle du preset étendue
pour la vitrine (titre héros ~56 px desktop / 36 px mobile).

## 4. Architecture

```
site/                         nouvelle app Astro (workspace npm), sortie statique
  src/
    i18n/fr.ts, en.ts         dictionnaires (en: typé `Dict = typeof fr` → clés obligatoires)
    i18n/routes.ts            correspondance des slugs FR <-> EN
    config/site.ts            nom, URL, numéro WhatsApp, e-mail contact, URL API, token analytics
    components/               sections de page (.astro), formulaire, calculateur
    layouts/Base.astro        <head> SEO, hreflang, OG, JSON-LD, analytics
    pages/…                   pages FR à la racine, pages EN sous pages/en/
packages/pricing/             grille + computeQuote() (TS pur, sans dépendance) + tests Vitest
packages/ui/                  + NovaskulLogo, + gamme jade et star dans tailwind-preset.cjs,
                              + NavItem.badge (compteur affiché dans Sidebar/Drawer)
backend/functions/src/modules/leads/
  submitDemoRequest.js        HTTPS public (onRequest)
  updateLead.js               callable superadmin
  index.js
backend/functions/src/lib/leadValidation.js   validation + normalisation (testée node --test)
backend/functions/src/lib/rateLimit.js        compteur par empreinte d'IP et par heure
backend/functions/src/services/email.js       envoi via l'API REST Resend (fetch, sans SDK)
super-admin/src/pages/Prospects.tsx           liste + tiroir de détail
```

- **Astro en sortie statique**, JavaScript limité à des scripts vanilla TS par îlot (calculateur,
  formulaire, menu mobile, sélecteur de langue). Pas de React sur la vitrine.
- **Tailwind** : la vitrine réutilise `@nova-school/ui/tailwind-preset` (Tailwind 3 dans le
  monorepo). La version d'Astro et la méthode d'intégration Tailwind sont fixées dans le plan
  (versions stables publiées depuis au moins deux semaines).
- **Hébergement** : 3ᵉ cible Firebase Hosting `site` dans `backend/firebase.json`
  (`public: "hosting/site"`, comme les deux apps ; `cleanUrls: true`, `trailingSlash: false`,
  `404.html`, en-têtes de cache : règle `**` en `no-cache` déclarée en premier, donc toutes les pages
  y compris les URL propres `/tarifs`, puis règle `/_astro/**` en `public, max-age=31536000, immutable`
  pour les assets fingerprintés, qui l'emporte car la dernière règle correspondante gagne ; un glob
  `**/*.html` ne conviendrait pas, `cleanUrls` faisant demander `/tarifs` et jamais `tarifs.html`), site
  Firebase `novaskul` (ou `novaskul-site` si l'identifiant est pris) dans `.firebaserc`. Script
  racine `build:site` qui construit puis copie `site/dist` vers `backend/hosting/site`.
- **Domaines** (après achat) : `novaskul.com` + `www` → site `site` ; plus tard `app.` → cible
  `admin-school`, `admin.` → cible `super-admin`. Procédure console Firebase documentée dans le
  README.

## 5. Pages et contenu

Slugs traduits ; le sélecteur de langue et les balises `hreflang` (+ `x-default` = FR) utilisent
`i18n/routes.ts`. Aucune redirection automatique selon la langue du navigateur.

| FR | EN | Rôle |
|---|---|---|
| `/` | `/en/` | Accueil (conversion) |
| `/espaces/pedagogie` | `/en/spaces/academics` | Page espace Pédagogie (SEO) |
| `/espaces/finances` | `/en/spaces/finance` | Page espace Finances (SEO) |
| `/espaces/pilotage` | `/en/spaces/insights` | Page espace Pilotage (SEO) |
| `/tarifs` | `/en/pricing` | Grille + calculateur |
| `/demo` | `/en/demo` | Formulaire de démo |
| `/mentions-legales` | `/en/legal-notice` | Mentions légales |
| `/confidentialite` | `/en/privacy` | Politique de confidentialité |
| `/cgv` | `/en/terms` | Conditions générales de vente |

**Accueil, dans l'ordre** :

1. Barre de navigation (sticky) : logo, Espaces, Tarifs, FAQ, FR/EN, « Se connecter » (URL de
   l'app école), bouton « Demander une démo ». Menu plein écran sur mobile.
2. Héros : titre, sous-titre, badge « Gratuit jusqu'à 50 élèves », boutons « Demander une démo »
   et « Voir les tarifs », maquette animée (CSS, respecte `prefers-reduced-motion`) de l'écran
   d'accueil des espaces.
3. Bandeau « Pensé pour vous » : MINESEC · MINEDUB · Bilingue FR/EN · MTN MoMo · Orange Money.
4. Avant / Avec Novaskul (bulletins, caisse, inscriptions, fiches de notes).
5. Les espaces : socle + Pédagogie, Finances, Pilotage — « Prenez seulement ce qu'il vous faut,
   tout reste connecté », lien vers chaque page espace.
6. Fonctionnalités phares : scanner IA des fiches de notes, bulletins avec QR anti-fraude
   vérifiable par tous, inscription par photo des pièces, relances de scolarité, usage mobile.
7. Comment ça marche : démo → configuration de l'établissement → premiers bulletins.
8. Aperçu des tarifs (paliers, « dès X FCFA/trimestre ») + lien `/tarifs`.
9. Sécurité et confiance : accès par rôle, bulletins vérifiables, données hébergées sur Google
   Cloud (Europe).
10. FAQ (accordéon `<details>`, sans JS).
11. Appel final + formulaire de démo.
12. Pied de page : WhatsApp, e-mail, liens légaux, langue.

**Section « Ils nous font confiance »** : composant prévu, désactivé par configuration tant
qu'aucun témoignage réel n'est fourni.

**Règles de contenu** :
- Ne revendiquer que des fonctionnalités qui existent dans le code actuel.
- Les chiffres chocs (ex. « bulletins en 10 minutes ») sont des brouillons marqués
  `// À VALIDER` dans les dictionnaires et listés dans la section 12 ; ils ne partent en
  production qu'après validation par des mesures réelles.
- Les pages légales sont des modèles à faire relire par un juriste avant mise en ligne
  (protection des données personnelles au Cameroun, vente en ligne).

## 6. SEO, performance, accessibilité, mesure d'audience

- Titre et description propres à chaque page et langue, URL canonique, Open Graph + Twitter Card,
  `@astrojs/sitemap` (avec alternates hreflang), `robots.txt`.
- JSON-LD : `Organization` (toutes les pages), `SoftwareApplication` avec `offers` générées
  depuis `packages/pricing` (accueil, tarifs), `FAQPage` (accueil).
- Images via `astro:assets` (AVIF/WebP, dimensions explicites, `loading="lazy"` hors héros),
  police auto-hébergée avec `font-display: swap` et préchargement.
- Accessibilité : contrastes AA (voir section 3), navigation clavier complète, focus visible,
  libellés de formulaire explicites, `lang` correct par page, animations désactivées sous
  `prefers-reduced-motion`.
- **Cloudflare Web Analytics** (sans cookie → pas de bandeau de consentement) : visites, pages
  vues. Événements de conversion (clic « Démo », clic WhatsApp, envoi du formulaire) via des
  attributs `data-cf-*`/beacon ; le script n'est injecté que si `site.ts` contient un token.

## 7. Demandes de démo

### 7.1 Formulaire (vitrine)

| Champ | Règle |
|---|---|
| `fullName` | requis, 2–80 caractères |
| `role` | requis : `fondateur` \| `directeur` \| `censeur` \| `econome` \| `autre` |
| `schoolName` | requis, 2–120 |
| `city` | requis, 2–80 |
| `schoolType` | requis : `primaire` \| `secondaire` \| `superieur` |
| `studentRange` | requis : `0-50` \| `51-300` \| `301-800` \| `801-2000` \| `2000+` (alignés sur les paliers) |
| `interests` | 0 à 3 parmi `pedagogie`, `finances`, `pilotage` |
| `phone` | requis ; normalisé en E.164. Cameroun : `+237`, `237` ou 9 chiffres commençant par 6 ou 2 → `+237XXXXXXXXX`. International : `+` suivi de 8 à 15 chiffres. |
| `email` | facultatif, format e-mail, ≤ 120 |
| `message` | facultatif, ≤ 1 000 |
| `consent` | requis, doit valoir `true` (case « J'accepte d'être recontacté » + lien confidentialité) |
| `quote` | facultatif : `{ students, espaces, period }` transmis par le calculateur — `students` entier 1–100 000, `espaces` sous-ensemble non vide des 3 espaces, `period` `trimestre` \| `annee`. Aucun montant n'est transmis ni stocké : le devis est recalculé avec `packages/pricing` à l'affichage dans le super-admin. |
| `locale`, `sourcePage` | ajoutés automatiquement |
| `website` | champ piège caché, doit rester vide |
| `elapsedMs` | durée (ms, entier) écoulée entre l'affichage du formulaire et l'envoi, mesurée par le navigateur avec une horloge monotone (`performance.now()`) : insensible à l'heure de l'appareil |

Le navigateur applique les mêmes règles que le serveur pour afficher les erreurs à côté du
champ ; le serveur fait foi. Pré-remplissage possible via paramètres d'URL venant du calculateur
(`/demo?eleves=420&espaces=pedagogie,finances&periode=annee`).

### 7.2 `submitDemoRequest` (Cloud Function HTTPS publique)

- `onRequest`, région `europe-west1`, POST JSON uniquement (corps ≤ 10 Ko), CORS restreint à la
  liste `SITE_ORIGINS` (paramètre d'environnement ; défaut : `https://novaskul.com`,
  `https://www.novaskul.com`, `http://localhost:4321`). Requête `OPTIONS` gérée.
- Choisie plutôt qu'un callable pour ne pas charger le SDK Firebase sur la vitrine.
- Étapes : origine → méthode → JSON → **anti-spam** → validation → limite de débit → écriture →
  notification.
- **Anti-spam** : si `website` est rempli, ou si `elapsedMs` est absent, inférieur à 3 000 ms ou
  supérieur à 24 h, la fonction répond `201` sans rien enregistrer (ne pas renseigner les robots).
- **Limite de débit** : 5 demandes par heure et par empreinte d'IP. Empreinte = HMAC-SHA256 de
  l'IP avec le secret `LEAD_HASH_SALT` ; l'IP en clair n'est jamais stockée. Compteur dans
  `/rateLimits/lead_{empreinte}_{AAAAMMJJHH}` incrémenté en transaction, avec un champ
  `expiresAt` couvert par une politique TTL Firestore (nettoyage automatique).
- **Réponses** : `201 {ok:true}` · `400 {error:"validation", fields:{champ:"code"}}` ·
  `403` origine refusée · `405` méthode · `413` corps trop gros · `429` limite atteinte ·
  `500 {error:"internal"}` (détail uniquement dans les logs).
- **Notification** : après l'écriture, e-mail via l'API REST Resend (secret `RESEND_API_KEY`,
  destinataire `NOTIFY_EMAIL`, expéditeur `NOTIFY_FROM` — l'adresse de test Resend tant que le
  domaine n'est pas vérifié, puis `notifications@novaskul.com`). Objet : « Nouvelle demande de
  démo — {école} ({ville}) » ; corps : tous les champs + lien vers la fiche dans le super-admin.
  Un échec d'envoi **n'empêche pas** l'enregistrement : il est journalisé et noté sur la demande
  (`notifyError`). Le comportement exact de l'adresse de test Resend est à revérifier dans sa
  documentation au moment de l'implémentation.

### 7.3 Modèle `/leads/{leadId}`

```
fullName, role, schoolName, city, schoolType, studentRange, interests[], phone (E.164),
email|null, message|null, consent: true, locale: 'fr'|'en', sourcePage,
quote: { students, espaces[], period } | null      // indicatif ; recalculé à l'affichage
status: 'nouveau' | 'contacte' | 'demo_planifiee' | 'converti' | 'perdu'
notes: [{ text, at, by }]
ipHash, createdAt, updatedAt, notifiedAt | null, notifyError | null
convertedSchoolId | null
```

- `firestore.rules` : `match /leads/{id} { allow read: if isSuperadmin(); allow write: if false; }`
  et `match /rateLimits/{id} { allow read, write: if false; }`.
- Index composite `leads (status ASC, createdAt DESC)` dans `firestore.indexes.json`.

### 7.4 `updateLead` (callable superadmin)

Entrée `{ leadId, status?, note?, convertedSchoolId? }` ; `requireSuperadmin` ; statut validé
contre l'énumération ; `note` (1–1 000) ajoutée à `notes` avec `at` et `by` (uid) ; met à jour
`updatedAt`. Erreur `not-found` si la demande n'existe pas.

### 7.5 WhatsApp

Lien `https://wa.me/{numéro}?text={message encodé}` ; numéro dans `site.ts` ; message selon la
langue et la page (« Bonjour, je souhaite une démo de Novaskul pour mon établissement. »).
Boutons : flottant sur mobile (bas droite, ne masque pas le contenu), pied de page, à côté du
formulaire, et dans l'état d'erreur réseau du formulaire.

### 7.6 Gestion des erreurs côté formulaire

- Erreurs de validation : message sous le champ, focus sur le premier champ en erreur.
- `429` : « Trop de demandes envoyées. Réessayez plus tard ou écrivez-nous sur WhatsApp. »
- Erreur réseau / `500` : données conservées, message + bouton WhatsApp pré-rempli avec le nom de
  l'école.
- Succès : « Merci, nous vous rappelons sous 24 h ouvrées. » + bouton WhatsApp.
- Bouton d'envoi désactivé pendant l'envoi pour éviter les doublons.

## 8. Page « Prospects » du super-admin

- Route `/prospects`, entrée de navigation « Prospects » avec un badge = nombre de demandes au
  statut `nouveau` (requête de comptage Firestore) — nécessite le champ optionnel
  `NavItem.badge?: number` dans `packages/ui`, rendu par `Sidebar` et `Drawer`.
- Liste lue directement dans Firestore (lecture autorisée au superadmin, comme les autres pages),
  plus récentes en premier, filtre par statut, recherche locale sur école/ville.
- Tiroir de détail : tous les champs, liens `tel:` et WhatsApp, changement de statut, ajout de
  notes (via `updateLead`), devis indicatif recalculé avec `packages/pricing`.
- Bouton **« Créer l'établissement »** : ouvre `/etablissements/nouveau` avec le formulaire
  pré-rempli (nom, type) via l'état de navigation ; après création réussie, `updateLead` passe la
  demande à `converti` avec `convertedSchoolId`.

## 9. Tarifs

### 9.1 `packages/pricing`

```ts
type EspaceId = 'pedagogie' | 'finances' | 'pilotage';
type Period = 'trimestre' | 'annee';
type TierId = 'decouverte' | 'essentiel' | 'etablissement' | 'grand' | 'sur_devis';

interface Tier { id: TierId; maxStudents: number | null; prices: Record<EspaceId, number> | null; free: boolean }
interface PricingConfig {
  currency: 'XAF'; tiers: Tier[]; packDiscount: number; annualDiscount: number;
  trimestresParAn: number; roundTo: number;
}

tierForStudents(students: number, config?): Tier
computeQuote({ students, espaces, period }, config?): Quote
type Quote =
  | { kind: 'free'; tierId: 'decouverte' }
  | { kind: 'devis'; tierId: 'sur_devis' }
  | { kind: 'priced'; tierId: 'essentiel' | 'etablissement' | 'grand'; period: Period;
      lines: { espace: EspaceId; perTrimestre: number }[];
      fullPrice: number; total: number; savings: number }   // montants en FCFA, entiers
```

Configuration par défaut (`config.ts`, **valeurs d'exemple à remplacer**, FCFA par trimestre) :

| Palier | Élèves | Pédagogie | Finances | Pilotage |
|---|---|---|---|---|
| `decouverte` | ≤ 50 | 0 | 0 | 0 (`free: true`, 3 espaces inclus) |
| `essentiel` | ≤ 300 | 25 000 | 20 000 | 10 000 |
| `etablissement` | ≤ 800 | 50 000 | 40 000 | 20 000 |
| `grand` | ≤ 2 000 | 90 000 | 70 000 | 35 000 |
| `sur_devis` | > 2 000 | — | — | — |

`packDiscount = 0.20`, `annualDiscount = 0.15`, `trimestresParAn = 3`, `roundTo = 100`.

**Règles** :
- `students` entier ≥ 1, sinon `RangeError` ; `espaces` non vide et sans doublon, sinon
  `RangeError` (le socle n'est pas un espace : il est toujours inclus).
- Palier = premier palier dont `maxStudents ≥ students` (bornes incluses : 50 → découverte,
  51 → essentiel).
- `base = Σ prix par trimestre des espaces choisis` ;
  `fullPrice = base × (période annuelle ? 3 : 1)` ;
  `total = arrondi(base × (3 espaces ? 1 − 0,20 : 1) × (annuel ? 3 × (1 − 0,15) : 1))` au
  multiple de 100 le plus proche ; `savings = fullPrice − total`. Les deux remises se
  multiplient (pack annuel = −32 %).
- Exemple de référence (test) : 120 élèves, 3 espaces, année → `fullPrice` 165 000,
  `total` 112 200, `savings` 52 800.
- Les frais de transaction Mobile Money ne sont pas inclus : mention « hors frais de transaction
  Mobile Money » à côté de chaque total.
- Ce package est la source unique du calcul : le paiement (sous-projet 4) devra l'utiliser ; au
  sous-projet 2, seules les données de `config.ts` migrent vers Firestore.

### 9.2 Calculateur (`/tarifs`)

Saisie du **nombre d'élèves** (palier déduit et affiché), cases des espaces (au moins une
cochée ; décocher la dernière est empêché avec un message), bascule trimestre/année, total en
direct (`Intl.NumberFormat` selon la langue, suffixe « FCFA »), économies affichées, cas gratuit
et « sur devis » gérés, bouton « Demander une démo avec cette offre » vers `/demo` pré-rempli.
Sans JavaScript, la grille statique des paliers reste lisible.

## 10. Tests et vérification

- `packages/pricing` (Vitest) : bornes de paliers (1, 50, 51, 300, 301, 800, 801, 2000, 2001),
  gratuit quelle que soit la sélection, chaque remise seule puis combinée, arrondi, exemple de
  référence, erreurs (`students` 0 / décimal, `espaces` vide ou en double).
- `backend/functions/src/lib/leadValidation.js` et `rateLimit.js` (`node --test`, aucune
  dépendance ajoutée ; script `test` ajouté à `functions/package.json`) : champs requis,
  énumérations, normalisation des téléphones (formats camerounais et internationaux, rejets),
  champ piège et délai, calcul de la clé horaire de limite.
- Build : `astro check` (couvre la parité des dictionnaires FR/EN grâce au typage
  `Dict = typeof fr`) puis `astro build` ; `npm run typecheck` pour `packages/ui` et `super-admin`.
- Bout en bout avec les émulateurs (functions, firestore, auth) : envoi depuis la vitrine
  (`http://localhost:4321`) → document `/leads` → affichage et changement de statut dans le
  super-admin → e-mail reçu (clé Resend réelle dans `functions/.secret.local`) ; vérification
  des cas 400/429 et de l'état d'erreur réseau.
- Lighthouse mobile sur l'aperçu de production (`astro preview`) : accueil, `/tarifs`, une page
  espace, en FR et en EN.

## 11. Configuration et secrets

| Élément | Où | Fourni par |
|---|---|---|
| Numéro WhatsApp, e-mail de contact, URL de l'app, token Cloudflare | `site/src/config/site.ts` | propriétaire |
| URL de `submitDemoRequest` | `site.ts` (une valeur par environnement via `import.meta.env`) | déploiement |
| `RESEND_API_KEY`, `LEAD_HASH_SALT` | Secret Manager (`firebase functions:secrets:set`) / `.secret.local` en local | propriétaire |
| `NOTIFY_EMAIL`, `NOTIFY_FROM`, `SITE_ORIGINS` | paramètres d'environnement des functions | propriétaire |
| Montants des paliers | `packages/pricing/src/config.ts` | propriétaire |

## 12. À fournir ou valider par le propriétaire avant la mise en ligne

1. Achat de `novaskul.com` (et vérification de marque OAPI).
2. Numéro WhatsApp professionnel et e-mail de réception des demandes.
3. Montants réels des paliers (les valeurs actuelles sont des exemples).
4. Validation ou remplacement des chiffres marqués `À VALIDER`.
5. Relecture juridique des mentions légales, de la politique de confidentialité et des CGV.
6. Compte Resend (clé API) et compte Cloudflare (token Web Analytics, facultatif).
7. Captures ou maquettes réelles de l'application à utiliser dans les visuels, si souhaité
   (sinon les visuels sont des maquettes stylisées de l'interface).

# Backend ERP — Gestion d'établissements scolaires

Implémentation du backend décrit dans `cahier-des-charges-backend-erp-etablissement.md` :
fonctions écrites au format Cloud Functions (Node 22) + Firestore.

**En production**, ces fonctions tournent sur **Render** (`functions/server.js`), les fichiers sont
chez **Supabase Storage**, et Firebase ne garde qu'Auth, Firestore et Hosting. Voir
[Production](#production--serveur-autonome-sur-render) et le [README racine](../README.md).

## Structure

```
backend/
  firebase.json, .firebaserc, firestore.rules, firestore.indexes.json, storage.rules
  functions/
    index.js                 -> src/index.js (exports toutes les Cloud Functions)
    server.js                 serveur de production : expose ces fonctions en HTTP (Render)
    src/
      config/                 init Admin SDK, constantes, en-têtes ministériels, config bulletin par défaut
      lib/                    helpers : auth/rôles, garde école active, garde assignation enseignant,
                               matricule/reçu (compteurs atomiques), calculs de moyennes/rangs,
                               rapprochement flou (fuse.js), génération PDF (pdf-lib + Puppeteer)
      services/supabaseStorage.js  stockage des fichiers chez Supabase (production)
      services/visionAI.js    proxy serveur vers Gemini (jamais de clé côté client) - modèle
                               `gemini-3.6-flash` (secours `gemini-4-hydrogen` puis `gemini-3.5-flash-lite`) via le SDK `@google/genai` (voir note ci-dessous)
      modules/                une Cloud Function par fichier, groupées par domaine
                               (superadmin, academic, teachers, students, payments, accounting,
                               grades, bulletins)
      triggers/                onStudentWritten : effectif de classe + décrément du quota école
```

## Principe de sécurité central

Toutes les **mutations** passent par des Cloud Functions `onCall` (Admin SDK), qui revérifient
systématiquement le rôle, le `schoolId` (via les Custom Claims du token, jamais une valeur
envoyée par le client) et le statut actif de l'établissement. `firestore.rules` n'autorise donc
que la **lecture** directe côté client (scope par rôle/école) et refuse toute écriture directe
(`allow write: if false` partout) — cf. section 11 du cahier des charges. `storage.rules` autorise
en plus l'upload direct des images brutes (pièces d'inscription, scans de fiches de notes) avant
leur traitement IA, mais pas l'écriture des PDF générés (bulletins, etc.), qui restent
exclusivement écrits par les Cloud Functions.

En production, `storage.rules` ne s'applique pas (les fichiers sont chez Supabase) : le serveur
applique les mêmes règles depuis `functions/src/lib/fileAccess.js`. **Modifier les deux.**

## Installation

```bash
cd functions
npm install
```

Le projet Firebase cible est `nova-aura`, configuré dans `.firebaserc` (résout le point ouvert
de la section 15 du cahier des charges : projet dédié, plutôt que le partage avec un projet
interne existant).

En production, les secrets sont des [variables d'environnement Render](#variables-denvironnement-render).
La suite de cette section ne concerne que les Cloud Functions et les émulateurs.

Définir les secrets (jamais en clair dans le code, jamais commit) :

```bash
firebase functions:secrets:set GEMINI_API_KEY
firebase functions:secrets:set BULLETIN_SIGNING_SECRET
```

`BULLETIN_SIGNING_SECRET` sert à signer le jeton encodé dans le QR code de chaque bulletin
(voir "Bulletins : logo, gabarit par établissement et QR code" ci-dessous) ; n'importe quelle
chaîne aléatoire longue convient (ex. `openssl rand -hex 32`).

`firebase functions:secrets:set` est interactif : il demande la valeur au clavier (elle ne
s'affiche pas) puis la stocke dans Google Cloud Secret Manager, sous le projet `nova-aura` -
jamais dans un fichier du repo. Elle est ensuite automatiquement injectée dans les fonctions qui
la déclarent via `secrets: [...]` (déjà fait pour `GEMINI_API_KEY` sur
`extractRegistrationDocument`/`processScannedGradeSheet`, et pour `BULLETIN_SIGNING_SECRET` sur
`generateBulletinPDF`/`confirmAndStoreBulletins`/`verifyBulletin`).

**Où obtenir une clé Gemini** : [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
(choisir le projet Google Cloud `nova-aura` existant plutôt que d'en créer un nouveau, pour que
la clé/le quota/la facturation restent rattachés au même projet Firebase).

**En local (émulateurs)**, Secret Manager n'est pas utilisé : créer un fichier
`functions/.secret.local` (déjà dans `.gitignore` - ne jamais le committer) :

```
GEMINI_API_KEY=la_cle_recuperee_sur_aistudio
BULLETIN_SIGNING_SECRET=une_chaine_aleatoire_quelconque
RESEND_API_KEY=re_quelconque
LEAD_HASH_SALT=une_chaine_aleatoire_quelconque
```

Les paramètres (`defineString`) se placent dans `functions/.env.local` (lui aussi ignoré par git) ;
sans eux, l'émulateur les demande au clavier et attend :

```
NOTIFY_EMAIL=vous@example.com
NOTIFY_FROM=Novaskul <onboarding@resend.dev>
SITE_ORIGINS=https://novaskul.com,http://localhost:4321
SUPERADMIN_URL=https://nova-aura-admin.web.app
```

## Émulateurs / développement local

```bash
firebase emulators:start --only functions,firestore,auth,storage
```

L'émulateur Firestore demande Java : installer un **JDK 17 ou 21** (LTS). Sous Windows, si le
démarrage échoue sur un socket Unix (chemin du dossier temporaire trop long ou avec espaces),
définir `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:/tmp` (dossier existant).

**Établissement de démonstration.** `scripts/seedDemo.js` crée un collège fictif complet, pour
voir toutes les interfaces ou faire une démonstration à un prospect : 6 classes, 46 élèves avec
paiements et reçus, 4 enseignants affectés, notes du 1er trimestre (bulletins calculables), appels
de la semaine, personnel et salaires, recettes et dépenses, demandes de correction, 4 prospects.
Un compte par rôle : `direction@`, `censeur@`, `sg@`, `prof@demo.novaskul.com` (et
`super@demo.novaskul.com` avec `--super-admin`). Relancer le script remet la démo à neuf.

```bash
cd backend/scripts && npm install
# Émulateurs (mot de passe demo1234) :
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node seedDemo.js --super-admin
# Projet en ligne (clé serviceAccountKey.json dans ce dossier ; mot de passe aléatoire affiché) :
node seedDemo.js --projet-reel
# Tout retirer :
node seedDemo.js --projet-reel --supprimer
```

Puis `npm run dev:admin-school` (ou `dev:super-admin`) à la racine : en mode développement, les
applications se branchent d'elles-mêmes sur les émulateurs.

L'émulateur Functions active CORS pour toutes les fonctions HTTP : un pré-vol `OPTIONS` d'une
origine refusée y reçoit 204, alors qu'en production `submitDemoRequest` répond 403. Vérifier ce
cas après déploiement, pas en local.

## Premier compte superadmin

Aucune Cloud Function ne peut créer un superadmin (aucun rôle n'est habilité à le faire). Voir
`scripts/bootstrapSuperadmin.js` : script one-shot à exécuter une seule fois par environnement,
avec une clé de compte de service téléchargée depuis la console Firebase (instructions en tête
du fichier).

```bash
cd scripts
npm install
node bootstrapSuperadmin.js --email=admin@nova-aura.app --password=UnMotDePasseSolide123!
```

## Déploiement

La procédure de production (Render pour le backend, Firebase Hosting pour le front) est dans le
[README racine](../README.md#déployer). Pour voir le front avant de remplacer la version en ligne :
`firebase hosting:channel:deploy apercu --expires 7d` (l'adresse de prévisualisation doit être
ajoutée à `APP_ORIGINS` pour que ses appels au serveur soient acceptés).

Le déploiement en Cloud Functions (`firebase deploy --only functions,storage`) reste possible si la
facturation est un jour réactivée ; il faut alors construire le front **sans** `VITE_API_URL`.

## Inscription en ligne (palier gratuit)

Les établissements de **50 élèves au plus** s'inscrivent seuls depuis `novaskul.com/app/inscription`
(boutons « Commencer gratuitement » du site), sans demande de démo : la fonction publique
`signupSchool` crée l'établissement (`maxStudents: 50`, `plan.tierId: "decouverte"`,
`source: "inscription_en_ligne"`) et le compte de la direction, puis prévient `NOTIFY_EMAIL`
par e-mail. Garde-fous : champ piège et délai minimal, 3 inscriptions par heure et par IP,
20 par heure au total (compteurs `rateLimits`), compte supprimé si l'établissement ne peut
pas être créé. Elle utilise les mêmes secrets que le formulaire de démo (`RESEND_API_KEY`,
`LEAD_HASH_SALT`). Au-delà de 50 élèves, l'inscription d'un élève est refusée par le quota :
le super-admin augmente `maxStudents` après accord commercial.

L'application école est servie par le site Hosting `site`, sous `/app` (même domaine que le
site vitrine) ; l'ancienne adresse `nova-aura.web.app` redirige vers `novaskul.web.app/app`.
Ajouter le domaine du site aux domaines autorisés d'Authentication.

## Production : serveur autonome sur Render

Le projet Firebase est sur l'offre gratuite **Spark** : Firestore, Auth et Hosting restent chez
Firebase, mais ni Cloud Functions ni Cloud Storage ne sont disponibles. `functions/server.js` fait
tourner **les mêmes fonctions** sur Render (fichier `render.yaml` à la racine), et les fichiers vont
chez Supabase Storage (1 Go gratuits). Les applications basculent dessus quand `VITE_API_URL` est
renseignée au build ; sans elle, elles appellent les Cloud Functions.

| Route | Rôle |
|---|---|
| `POST /call/<nom>` | fonctions appelables (jeton Firebase dans `Authorization: Bearer`) |
| `/http/<nom>` | fonctions HTTP publiques (`submitDemoRequest`, `verifyBulletin`) |
| `POST /files/upload?path=` | dépôt d'une image |
| `GET /files/url?path=` | lien de lecture temporaire d'un fichier |
| `GET /healthz` | état du serveur |

Ce qui diffère des Cloud Functions :

- Les triggers Firestore n'existent pas : `INLINE_TRIGGERS=true` (fixé par le serveur) fait
  exécuter leur logique par les fonctions qui écrivent (`lib/inlineTriggers.js`).
- Les options `memory` et `timeoutSeconds` des fonctions sont sans effet : toutes partagent les
  512 Mo de l'instance.
- Sur l'offre gratuite de Render, le service **s'endort après 15 minutes** sans requête : la
  première action suivante peut prendre près d'une minute. 750 heures gratuites par mois
  suffisent à un service ; un ping toutes les 10 minutes sur `/healthz` le garde éveillé.
- 512 Mo de mémoire : la génération des bulletins PDF (Chromium) est le point fragile, à
  vérifier sur une vraie classe. Le passage à des PDF produits dans le navigateur est prévu
  (spec licences §13).
- Les fichiers déposés dans Firebase Storage avant la bascule ne sont pas copiés vers Supabase
  par le code.
- **Scanner IA** : laisser `GEMINI_API_KEY` vide tant que la clé est sur l'offre gratuite de
  Gemini, dont les données peuvent servir à Google (photos de fiches d'élèves mineurs). Le
  scanner répond alors « saisissez les informations à la main ».

### Variables d'environnement Render

| Variable | Valeur |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | contenu JSON de la clé du compte de service (**secret**) |
| `STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | projet Supabase, clé `service_role` (**secret**) |
| `SUPABASE_BUCKET` | `novaskul` (compartiment privé) |
| `PUBLIC_API_URL` | `https://novaskul-api.onrender.com` (adresse mise dans le QR des bulletins) |
| `APP_ORIGINS` | adresses des applications autorisées, séparées par des virgules |
| `SITE_ORIGINS` | adresses autorisées pour le formulaire de démo et l'inscription |
| `SUPERADMIN_URL` | adresse du super-admin |
| `BULLETIN_SIGNING_SECRET` | signature des QR ; la changer invalide les bulletins déjà imprimés |
| `LEAD_HASH_SALT` | sel de hachage des adresses IP |
| `RESEND_API_KEY`, `NOTIFY_EMAIL`, `NOTIFY_FROM` | envoi des e-mails (voir `../site/README.md`) |
| `GEMINI_API_KEY` | scanner IA, facultatif |

### Mise en place (déjà faite, à refaire pour un nouvel environnement)

1. **Firebase** : Paramètres du projet > Comptes de service > Générer une nouvelle clé privée.
   Garder le fichier JSON en lieu sûr, ne jamais le committer.
2. **Supabase** : créer un projet, puis Storage > New bucket `novaskul`, **privé**. Récupérer l'URL
   du projet et la clé `service_role` (Project Settings > API).
3. **Render** : New > Blueprint > le dépôt GitHub. Renseigner les variables ci-dessus, puis
   vérifier `https://<service>/healthz`.
4. **Applications et site** : construire avec `VITE_API_URL` et `PUBLIC_LEAD_ENDPOINT`, puis
   publier (voir le [README racine](../README.md#front-firebase-hosting)).

Essai en local avec les émulateurs : démarrer `firebase emulators:start --only auth,firestore`,
puis dans `functions/` :
`FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 GCLOUD_PROJECT=nova-aura APP_ORIGINS=http://localhost:5173 PORT=8090 npm start`,
et `VITE_API_URL=http://127.0.0.1:8090 npm run dev:admin-school` à la racine.

## Site vitrine et demandes de démo

`firebase.json` déclare une troisième cible Hosting, `site` (site Hosting `novaskul`, dossier
`hosting/site`, rempli par `npm run build:site` depuis la racine du dépôt), et les fonctions
`submitDemoRequest` (formulaire public de démo) et `updateLead` (page « Prospects » du super-admin) servent
le site vitrine. En production, ce sont des variables Render. Secrets (`RESEND_API_KEY`, `LEAD_HASH_SALT`), paramètres (`NOTIFY_EMAIL`, `NOTIFY_FROM`,
`SITE_ORIGINS`, `SUPERADMIN_URL`), politiques TTL de `leads` et `rateLimits`, branchement des domaines et
vérification de la limite de débit : voir [`../site/README.md`](../site/README.md).

## Modèle et SDK Gemini

`services/visionAI.js` utilise le SDK **`@google/genai`** (`ai.models.generateContent(...)`) et
le modèle **`gemini-3.6-flash`** par défaut, avec bascule sur `gemini-4-hydrogen` puis `gemini-3.5-flash-lite` quand Google répond 503/429, le tout en moins de 50 s (choix du 2026-12-09 ; configurable sans redéploiement via la variable
d'environnement `GEMINI_MODEL`, ex. pour basculer vers `gemini-2.5-flash` si le coût prime sur
la capacité). Ce choix a été vérifié le 2026-09-02 directement sur la documentation officielle
([ai.google.dev/gemini-api/docs/models](https://ai.google.dev/gemini-api/docs/models),
[/gemini-3.7-flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.7-flash),
[guide de migration](https://ai.google.dev/gemini-api/docs/migrate)) :

- `gemini-2.0-flash` (un temps envisagé) est **retiré** (shutdown) ; `gemini-3.7-flash` est le
  modèle flash multimodal stable/GA courant (mise à jour août 2026), avec entrée image + sortie
  JSON structurée (`responseMimeType: "application/json"`), ce qui correspond exactement à
  l'usage fait ici (extraction OCR de pièces d'inscription et de fiches de notes scannées).
- L'ancien SDK `@google/generative-ai` est **déprécié depuis le 30/11/2025** au profit de
  `@google/genai`, en disponibilité générale (GA) et activement maintenu - c'est celui utilisé
  ici (`new GoogleGenAI({apiKey}); await ai.models.generateContent({model, contents, config})`).

Comme toute recommandation de modèle IA évolue vite, revérifier
[ai.google.dev/gemini-api/docs/models](https://ai.google.dev/gemini-api/docs/models) avant un
prochain déploiement si beaucoup de temps s'est écoulé depuis cette implémentation.

## Bulletins : logo, gabarit par établissement et QR code

`lib/pdf/bulletinHtml.js` reproduit d'assez près la structure des deux modèles fournis par le
client :

- **`renderPrimaireBulletin`** (modèle École publique de Biyem-assi) : trimestriel, matières
  regroupées par domaine avec sous-totaux ("TOTAL SCIENCES", "TOTAL LANGUES"...), appréciation
  qualitative par matière, et 4 encarts de synthèse (résultat de l'élève / profil de classe /
  travail de l'élève / conduite).
- **`renderSecondaireBulletin`** (modèle Lycée Bilingue de Deido) : annuel, matières à plat,
  6 séquences regroupées visuellement par trimestre (SEQ1/SEQ2 → Trim.1, etc.), récapitulatif
  Moyenne/Rang/Profil de classe par trimestre puis annuel (calculé par
  `computeGeneralForIndices` dans `lib/gradeCalculations.js`, qui restreint le calcul habituel
  à un sous-ensemble d'indices de séquences), section Discipline, décision du conseil de classe.

Le gabarit utilisé est choisi automatiquement via `config.regroupementParDomaine` (déjà la
donnée structurante du modèle - section 10.2), donc personnalisable établissement par
établissement sans changement de code : un établissement peut avoir son propre
`bulletinTemplateConfig` (labels de domaines, seuils d'appréciation, champs de discipline...)
tout en réutilisant l'un des deux gabarits.

**Logo de l'établissement** : `setSchoolLogo` (superadmin) associe un fichier déjà déposé par
le client dans Storage (`schools/{schoolId}/logo/...`, autorisé par `storage.rules`) à l'école,
en renseignant `logoStoragePath` (source de vérité, téléchargé via Admin SDK puis encodé en
data URI par `lib/pdf/assets.js` avant d'être injecté dans le HTML - plus fiable qu'un `<img>`
réseau pendant le rendu Puppeteer) et `logoUrl` (URL signée longue durée, pour un éventuel
aperçu côté frontend uniquement). Un établissement sans logo affiche un espace réservé neutre
plutôt que de faire échouer la génération du bulletin.

**QR code de vérification** (nouvelle demande) : chaque bulletin généré (aperçu ou définitif)
embarque un QR encodant un jeton signé (HMAC-SHA256, secret `BULLETIN_SIGNING_SECRET`,
`lib/bulletinVerification.js`) contenant juste assez d'identifiants (`schoolId`, `studentId`,
`periodId`, `bulletinId`) pour retrouver le bulletin. Le QR pointe vers la fonction HTTPS
publique `verifyBulletin` (`onRequest`, sans authentification - elle doit être accessible à
quiconque scanne un bulletin papier ou PDF), qui revérifie la signature PUIS l'état réel du
bulletin en base (`status === 'confirme'`) avant d'afficher une page de confirmation minimale
(établissement, élève, matricule, moyenne, rang - rien que le document papier n'affiche déjà).
Un bulletin encore en brouillon, falsifié, ou dont le jeton est invalide affiche "NON
AUTHENTIFIÉ". L'URL est construite dynamiquement (`lib/functionsUrl.js`) à partir de
`https://{REGION}-{GCLOUD_PROJECT}.cloudfunctions.net/verifyBulletin` - alias stable que
Firebase maintient pour les fonctions HTTPS 2nd Gen déployées via la CLI.

En production, `PUBLIC_API_URL` est renseignée et le QR pointe vers
`<PUBLIC_API_URL>/http/verifyBulletin`. Les bulletins imprimés avant la bascule portent l'ancienne
adresse `cloudfunctions.net`, qui ne répond plus.

## Choix d'implémentation notables (au-delà du texte littéral du cahier des charges)

- **Timestamps normalisés en ISO 8601 dans les réponses des Cloud Functions** (`lib/timestamps.js`) :
  un `Timestamp` Admin SDK renvoyé tel quel dans le résultat d'un callable traverserait en JSON
  comme `{_seconds, _nanoseconds}`, peu exploitable côté frontend. Concerne `listSchools`
  (`createdAt`) et `getStudentStatement` (`paidAt` de chaque paiement). Ne concerne PAS les
  lectures Firestore faites directement par le frontend via le SDK client : celles-ci reçoivent
  de vrais objets `Timestamp` (avec `.toDate()`), comme d'habitude.
- **`code` sur `/schools/{schoolId}`** : champ ajouté (non listé en 3.1) car requis par le
  format de matricule `{codeEcole}-{anneeScolaire}-{compteur}` (section 5.3). Défini à la
  création de l'établissement (`createSchool`).
- **`adminUid` sur `/schools/{schoolId}`** : UID Firebase Auth du compte admin école, nécessaire
  pour réinitialiser son mot de passe et le désactiver en cas de suspension.
- **ID des documents `/teachers/{teacherId}` = UID Firebase Auth** de l'enseignant : simplifie
  la vérification de ses assignations à la fois dans les règles Firestore et dans les Cloud
  Functions (`teacherGuard.js`).
- **`assignedClassIds` sur `/teachers/{teacherId}`** : liste dénormalisée des `classId` dérivée
  de `assignments`, maintenue par `createTeacherAccount`/`updateTeacherAssignments`. Nécessaire
  car le langage des règles de sécurité Firestore ne permet pas de filtrer un tableau de maps
  par une lambda (`assignments.filter(a => a.classId == ...)` n'est pas supporté) ; seul
  l'opérateur `in` sur un tableau de scalaires l'est.
- **`updateTeacherAssignments`** : ajoutée bien qu'absente de la section 12, car
  `createTeacherAccount` seule ne permettrait jamais de faire évoluer les assignations d'un
  enseignant en cours d'année (remplacement, changement de matière...).
- **Contrôle de quota élèves** : effectué de façon strictement atomique DANS la transaction
  Firestore de `registerStudent` (lecture + incrément de `currentStudentCount` + incrément du
  compteur de matricule + création de l'élève), pour éliminer tout risque de dépassement en cas
  d'inscriptions simultanées. Le **décrément** lors d'une désinscription, lui, est géré par un
  trigger (`onStudentWritten`), conformément à la mention "trigger" du cahier des charges — un
  décrément n'a pas le même besoin d'atomicité stricte qu'un contrôle de plafond.
- **`pendingStudentId` en entrée de `registerStudent`** : les règles Storage exigent le
  `studentId` dans le chemin des pièces d'inscription (`.../students/{studentId}/documents/...`),
  qui doit donc être connu du client avant l'upload — donc avant que `registerStudent` ne crée
  le document élève. Le client génère cet ID côté SDK (`doc().id`, sans écriture), l'utilise
  comme dossier d'upload, puis le transmet à `registerStudent` qui l'utilise comme ID définitif
  au lieu d'un ID auto-généré. Sans cela, le parcours "capture de documents" n'aurait pas pu
  associer les pièces jointes à l'élève au moment de l'upload.
- **`classId`/`subjectId` ajoutés aux documents `/grades`** (en plus de l'ID composite
  `studentId_subjectId_periodId_sequenceKey`) : nécessaires pour que les règles Firestore et les
  requêtes de calcul de bulletin puissent filtrer par classe/période sans lecture supplémentaire.
- **Regroupement par domaine** (bulletin primaire) : piloté par le champ `category` de chaque
  matière (section 3.3), `bulletinTemplateConfig.domaines` ne servant qu'à fournir le libellé
  d'affichage et l'ordre de chaque domaine.
- **Règle de traitement des absences/notes manquantes** (section 10.3) : une séquence sans note
  est exclue de la moyenne (plutôt que comptée 0). Volontairement simple et centralisé dans
  `lib/gradeCalculations.js` — le cahier des charges indique explicitement que la règle définitive
  doit être reconfirmée avec l'équipe pédagogique de chaque établissement.
- **`updateStudentStatus` et `resetTeacherPassword`** : ajoutées bien que absentes du tableau
  récapitulatif de la section 12, car explicitement nécessaires au texte des sections 3.4 et 9.1.
- **Gabarit HTML des bulletins** (`lib/pdf/bulletinHtml.js`) : structure générique couvrant les
  deux logiques décrites (primaire à domaines / secondaire annuel à plat), mais l'habillage
  graphique fin (logos, mise en page pixel-perfect des deux modèles papier fournis) est à
  affiner avec l'équipe frontend/design lors de l'intégration — ces images sources n'étaient pas
  disponibles pour cette implémentation backend.
- **Rôles `censeur`/`surveillant_general`** (2026-09-05, hors cahier des charges initial) :
  ajoutés de façon additive à côté de `admin_ecole`/`enseignant`, sans renommer `admin_ecole`
  (qui reste techniquement le rôle proviseur) pour limiter le risque de régression sur
  l'existant. `censeur` = mêmes droits que `admin_ecole` sauf la finance
  (`requirePedagogicalStaff` dans `lib/errors.js`, exclut explicitement `payments`/
  `accounting`) ; `surveillant_general` = contrôle des présences uniquement
  (`requireAttendanceStaff`). Comptes créés via `createStaffAccount`, réservée au proviseur
  (`requireAdminEcole`, pas `requirePedagogicalStaff` : dans la hiérarchie réelle, c'est le
  proviseur qui nomme censeur/SG, jamais l'inverse), stockés dans `/staffAccounts/{uid}` —
  distinct de `/staff` (registre de paie sans lien Auth, `setStaffSalary.js`) et de `/teachers`
  (champs propres aux affectations classe/matière).
- **Module Présences** (`modules/attendance/`, 2026-09-05, hors cahier des charges initial) :
  `scanAttendanceSheet` réutilise `matchGradeRows` (`lib/fuzzyMatch.js`) tel quel — déjà
  générique sur `{rawName, value}`, aucune duplication nécessaire pour le rapprochement flou
  présent/absent. Volontairement **sans décodage QR**, à la différence de
  `processScannedGradeSheet` : `classId`/`date` sont choisis explicitement dans l'app par le
  surveillant général avant la photo (il n'a pas d'assignations classe/matière comme un
  enseignant, donc pas de risque de confusion à vérifier). L'alerte SMS sur seuil d'absences
  (`triggers/onAttendanceWritten.js`) journalise dans `/smsLog` plutôt que d'appeler un vrai
  fournisseur : le choix du fournisseur (Africa's Talking, Twilio, un agrégateur camerounais...)
  est explicitement laissé ouvert (voir `services/smsProvider.js`), le coût réel dépendant
  entièrement de ce choix et non de Firebase (qui n'a pas de service natif d'envoi de SMS vers
  un numéro arbitraire — seulement de l'auth par OTP, impropre à un usage de notification).

## Points de la section 15 encore ouverts

Ce backend implémente les valeurs par défaut proposées dans le cahier des charges (seuils
d'appréciation, format du matricule, reçus non persistés, etc.). Ils restent configurables sans
redéploiement via `bulletinTemplateConfig` (`configureAcademicPeriods` avec
`action: "updateBulletinTemplateConfig"`) ou directement en base pour les autres. Restent à
trancher avec le client avant mise en production :

- ~~Choix définitif du projet Firebase~~ : tranché — projet dédié `nova-aura`.
- Le modèle de tarification/l'éventuelle facturation SaaS n'est pas couvert (hors périmètre).
- Portail parent/élève lecture seule (V2, non implémenté ici mais compatible avec l'architecture
  de rôles en place).

# Site vitrine Novaskul

Site marketing de Novaskul : pages statiques en français et en anglais (Astro 7, sortie 100 % statique,
un fichier HTML par page), servies par Firebase Hosting. Le formulaire de démo envoie ses données à la
Cloud Function `submitDemoRequest` du dossier `backend/`, qui enregistre la demande dans Firestore et
prévient le propriétaire par e-mail (Resend).

Ce document suit l'ordre de la mise en ligne. Les commandes `firebase` se lancent depuis `backend/`, les
commandes `npm` depuis la racine du dépôt (sauf mention contraire). Aucun secret ne se trouve dans ce
dépôt : ils vivent dans Google Secret Manager ou dans des fichiers ignorés par git.

## 1. Développer en local

Prérequis : Node 22 ou plus, `npm install` à la racine du dépôt, et la CLI Firebase
(`npm install -g firebase-tools`, puis `firebase login`).

```bash
npm run dev:site                 # http://localhost:4321
npm test --workspace site        # tests Vitest
```

### Tester le formulaire de démo avec les émulateurs

Sans émulateur, le formulaire affiche son message d'échec avec le bouton WhatsApp : c'est le
comportement prévu quand la fonction est injoignable. Pour tester l'envoi complet :

1. Une fois : `npm install` dans `backend/functions`. Les émulateurs Firestore ont aussi besoin de Java.
2. Créer `backend/functions/.secret.local` (ignoré par git), un secret par ligne :

   ```
   RESEND_API_KEY=une_cle_resend_de_test
   LEAD_HASH_SALT=une_chaine_aleatoire_quelconque
   ```

3. Créer `backend/functions/.env.local` (ignoré par git) :

   ```
   NOTIFY_EMAIL=votre.adresse@exemple.com
   ```

   Voir la section 5 : tant que le domaine n'est pas vérifié chez Resend, cette adresse doit être celle du
   compte Resend.
4. Lancer les émulateurs, depuis `backend/` :

   ```bash
   firebase emulators:start --only functions,firestore,auth
   ```

5. Dans un autre terminal, depuis la racine : `npm run dev:site`. En développement, le site appelle
   l'émulateur (`http://127.0.0.1:5001/nova-aura/europe-west1/submitDemoRequest`, réglé dans
   `site/src/config/site.ts`) ; `http://localhost:4321` fait partie des origines autorisées par défaut.

Variables facultatives, à mettre dans `site/.env` (ignoré par git) ou dans l'environnement du build :

| Variable                    | Rôle                                                                     |
| --------------------------- | ------------------------------------------------------------------------ |
| `PUBLIC_LEAD_ENDPOINT`      | Adresse de `submitDemoRequest`. **Obligatoire en production** (section 5) |
| `PUBLIC_CF_ANALYTICS_TOKEN` | Token Cloudflare Web Analytics (section 6) ; vide : aucun script n'est ajouté |

## 2. Construire le site

```bash
npm run build:site
```

Cette commande enchaîne trois étapes :

1. `astro check` : vérification des types (le build s'arrête à la moindre erreur) ;
2. `astro build` : génération de `site/dist` (une page HTML par route, `sitemap.xml`, `robots.txt`, `404.html`) ;
3. `site/scripts/copy-to-hosting.mjs` : vide `backend/hosting/site` puis y copie `site/dist`. Ce dossier est
   ignoré par git et c'est lui que Firebase publie.

À savoir : `sitemap.xml` est généré à partir de la table des routes (`site/src/i18n/routes.ts`), avec les
liens `hreflang` ; les pages de remerciement (`/demo/merci`, `/en/demo/thanks`) sont en `noindex` et
volontairement absentes du sitemap. La configuration Hosting (`backend/firebase.json`, cible `site`)
publie les URL sans `.html` et sans slash final, force la revalidation de toutes les pages
(`Cache-Control: no-cache` sur `**`, URL propres comprises) puis met en cache un an les fichiers de `/_astro/`
(leur nom change à chaque build) par une seconde règle placée après, qui l'emporte : l'ordre des règles de
`headers` compte.

## 3. Première mise en ligne sur Firebase Hosting

La cible `site` est déjà déclarée dans `backend/firebase.json` et reliée au site Hosting `novaskul` dans
`backend/.firebaserc`. Il reste à créer ce site Hosting, une seule fois :

1. Créer le site :

   ```bash
   cd backend
   firebase hosting:sites:create novaskul
   ```

   Si le nom est déjà pris, choisir un autre nom (par exemple `novaskul-site`), puis mettre à jour
   `backend/.firebaserc` : `"site": ["novaskul-site"]`.
2. Construire (`npm run build:site`, depuis la racine).
3. Publier uniquement le site vitrine, sans toucher aux deux applications :

   ```bash
   cd backend
   firebase deploy --only hosting:site
   ```

4. Vérifier l'adresse `https://novaskul.web.app` (ou `https://<nom-choisi>.web.app`) : pages FR et EN,
   `/tarifs`, une page inconnue (doit afficher la 404 du site), `/sitemap.xml` et `/robots.txt`.
5. Contrôler les en-têtes de cache :

   ```bash
   curl -I https://novaskul.web.app/tarifs
   curl -I https://novaskul.web.app/_astro/<un-fichier>      # adresse prise dans le code source de la page
   ```

   La première réponse doit contenir `cache-control: no-cache`, la seconde
   `cache-control: public, max-age=31536000, immutable`. Sinon, ajuster les règles `headers` de la cible
   `site` dans `backend/firebase.json` (une page servie avec `max-age=3600` peut rester périmée une heure
   chez un visiteur et réclamer des fichiers `_astro` supprimés par le déploiement suivant), puis republier.

Le formulaire de démo n'est pas utilisable depuis `*.web.app` tant que cette origine n'est pas autorisée
côté fonction : ajouter `https://novaskul.web.app` à `SITE_ORIGINS` (section 5) si vous voulez le tester
avant le branchement du domaine.

## 4. Brancher les domaines

Dans la console Firebase : Hosting, choisir le site en haut de la page, puis « Ajouter un domaine
personnalisé ».

1. **`novaskul.com`** sur le site `novaskul` : saisir le domaine, puis créer chez le registrar les
   enregistrements DNS que la console affiche (un enregistrement TXT de vérification, puis les
   enregistrements A ou AAAA). Le certificat HTTPS est émis automatiquement ; compter de quelques minutes à
   quelques heures.
2. **`www.novaskul.com`** sur le même site : à ajouter aussi, de préférence en redirection vers
   `novaskul.com` (option proposée par la console).
3. **L'application école** est servie par ce même site, sous `/app` (`novaskul.com/app`) : rien à
   brancher pour elle. Dans la console Firebase, ajouter `novaskul.com` aux **domaines autorisés**
   d'Authentication (Authentication > Paramètres), sinon la connexion échoue sur ce domaine.
   L'ancienne adresse `nova-aura.web.app` redirige vers `/app` (cible `admin-school` de
   `firebase.json`, une règle pour la racine et une pour les autres chemins, en 302 tant que l'adresse
   finale n'est pas fixée) : passer les deux destinations à `https://novaskul.com/app...` une fois le
   domaine actif.
   Le super-admin garde son site (`nova-aura-admin`, éventuellement `admin.novaskul.com`) ; mettre
   alors à jour `SUPERADMIN_URL` dans `backend/functions/.env`, puis republier.

Une fois le domaine actif, déclarer `https://novaskul.com/sitemap.xml` dans Google Search Console.

## 5. Formulaire de démo : secrets, e-mails et fonction

**En production, la fonction est servie par Render.** Les secrets et paramètres ci-dessous se
saisissent dans les variables d'environnement du service `novaskul-api` (voir
[`../backend/README.md`](../backend/README.md#variables-denvironnement-render)), et le site se
construit avec :

```powershell
$env:PUBLIC_LEAD_ENDPOINT = "https://novaskul-api.onrender.com/http/submitDemoRequest"
npm run build:site
```

Sans cette variable, le formulaire vise l'ancienne Cloud Function et échoue. Les commandes
`firebase functions:secrets:set` et le fichier `.env` qui suivent ne servent que pour un
déploiement en Cloud Functions ou les émulateurs.

### Secrets (Google Secret Manager)

Depuis `backend/`, une commande par secret ; la CLI demande la valeur au clavier :

```bash
firebase functions:secrets:set RESEND_API_KEY
firebase functions:secrets:set LEAD_HASH_SALT
```

- `RESEND_API_KEY` : clé d'API du compte Resend (resend.com > API Keys).
- `LEAD_HASH_SALT` : chaîne aléatoire longue qui sert à hacher les adresses IP. Pour en générer une :
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. La changer remet les compteurs de
  limite de débit à zéro (les anciennes empreintes ne correspondent plus).

### Paramètres : `backend/functions/.env`

Créer ce fichier (ignoré par git, déployé avec les fonctions) :

```
NOTIFY_EMAIL=adresse.du.compte.resend@exemple.com
NOTIFY_FROM=Novaskul <onboarding@resend.dev>
SITE_ORIGINS=https://novaskul.com,https://www.novaskul.com
SUPERADMIN_URL=https://nova-aura-admin.web.app
```

- `NOTIFY_EMAIL` : adresse qui reçoit les demandes de démo. **Tant que le domaine `novaskul.com` n'est pas
  vérifié chez Resend, elle doit être l'adresse e-mail du compte Resend lui-même** : l'expéditeur de test ne
  délivre qu'à cette adresse.
- `NOTIFY_FROM` : expéditeur. Tant que le domaine n'est pas vérifié, garder l'expéditeur de test de Resend
  (`onboarding@resend.dev`, valeur par défaut). Après vérification (Resend > Domains > Add Domain, puis les
  enregistrements DNS demandés), passer à une adresse du domaine, par exemple
  `Novaskul <notifications@novaskul.com>`, et `NOTIFY_EMAIL` peut alors devenir n'importe quelle boîte.
- `SITE_ORIGINS` : origines autorisées à appeler la fonction (CORS), séparées par des virgules. Sans ce
  paramètre : `novaskul.com`, `www.novaskul.com` et `http://localhost:4321`. Ajouter `https://novaskul.web.app`
  pour tester avant le branchement du domaine.
- `SUPERADMIN_URL` : adresse du super-admin, utilisée pour le lien « Voir la fiche dans le super-admin » de l'e-mail.

### Déploiement de la fonction et des règles (Cloud Functions seulement)

```bash
cd backend
npm install --prefix functions
firebase deploy --only functions,firestore:rules,firestore:indexes
```

L'adresse de la fonction est `https://europe-west1-nova-aura.cloudfunctions.net/submitDemoRequest`, celle que
le site utilise en production (modifiable par `PUBLIC_LEAD_ENDPOINT`). Premier essai de bout en bout :
remplir le formulaire de `https://novaskul.com/demo` avec de fausses données, vérifier l'arrivée de l'e-mail,
la page de remerciement et la demande dans la page « Prospects » du super-admin, puis la supprimer.

### Limite de débit : à confirmer une fois sur la fonction déployée

Chaque adresse IP est limitée à 5 demandes par heure, et un plafond global de 60 demandes par heure
s'applique à l'ensemble des visiteurs. Un attaquant qui change d'IP peut donc épuiser ce plafond : les
visiteurs légitimes voient alors le message de limite (429) accompagné du bouton WhatsApp.

La clé par IP utilise l'entrée la plus à droite de l'en-tête `X-Forwarded-For`, celle que le frontal Google
ajoute lui-même : tout ce qui se trouve à sa gauche peut être falsifié par le visiteur. Cette hypothèse se
confirme en une fois, après le premier déploiement.

**À confirmer sur Render** : ce raisonnement a été écrit pour le frontal Google. Derrière le proxy
de Render, la dernière adresse de `X-Forwarded-For` peut ne pas être celle du visiteur.

La vérification :

1. Ouvrir `https://novaskul.com/demo` avec les outils de développement (onglet Réseau), envoyer le formulaire
   avec de fausses données, puis « Copier au format cURL » la requête `submitDemoRequest`.
2. Rejouer cette même commande deux fois, **sans toucher au corps** (donc avec le même `requestId`), en
   ajoutant seulement un en-tête falsifié différent à chaque fois : `-H "X-Forwarded-For: 1.2.3.4"`, puis
   `-H "X-Forwarded-For: 5.6.7.8"`. Le `requestId` copié depuis le formulaire est déjà valide ; si vous
   construisez la requête à la main, il doit être un UUID v4 (autre format : réponse 400 avant tout compteur),
   par exemple celui de `node -e "console.log(crypto.randomUUID())"`. Rejouer le même `requestId` ne crée ni
   nouvelle demande ni e-mail (la fonction répond 201 comme pour un renvoi), mais le compteur par IP est
   incrémenté à chaque fois : c'est ce que l'on observe. Rester sous 5 envois dans l'heure, sinon la réponse
   est un 429.
3. Dans la console Firestore, collection `rateLimits`, regarder les documents `lead_<empreinte>_<AAAAMMJJHH>`.
   L'heure `AAAAMMJJHH` est en **UTC** (à 14 h 30 au Cameroun, elle vaut 13) : faire les trois envois dans la
   même heure UTC. Il doit y avoir **un seul** document pour cette heure, avec `count` à 3 (l'envoi d'origine
   et les deux rejeux). Si un document supplémentaire apparaît pour chaque valeur falsifiée, la limite par
   IP est contournable : à signaler avant le lancement.
4. Supprimer la demande de test (page « Prospects » du super-admin ou console Firestore).

### Suppression automatique des données (TTL)

Deux politiques TTL sont déclarées dans `backend/firestore.indexes.json` (`fieldOverrides`) et déployées par
`firebase deploy --only firestore:indexes` :

- `rateLimits.expiresAt` : les compteurs de limite de débit disparaissent d'eux-mêmes ;
- `leads.expiresAt` : une demande de démo est supprimée 12 mois après sa création, sauf si elle a été
  convertie en école (passer le statut à « converti » retire `expiresAt` et conserve la fiche).

Si le déploiement refuse ces `fieldOverrides`, les activer à la main : console Firebase > Firestore > TTL >
créer une politique pour le groupe de collections `leads` et le champ `expiresAt`, puis une autre pour
`rateLimits` et `expiresAt`. La suppression n'est pas instantanée (en général sous 24 h après l'échéance).

**À faire à la main** : la politique de confidentialité promet aussi la suppression des demandes après 12
mois. Les copies envoyées par e-mail (objet « Nouvelle demande de démo — … ») ne sont pas couvertes par le
TTL : à purger dans la boîte de réception du propriétaire, dans ce même délai de 12 mois (un rappel
mensuel ou trimestriel suffit).

## 6. Mesure d'audience (Cloudflare Web Analytics, facultatif)

1. Dans Cloudflare : Web Analytics > Add a site, saisir `novaskul.com`, copier le token du script.
2. Définir `PUBLIC_CF_ANALYTICS_TOKEN` (dans `site/.env` ou dans l'environnement) avant `npm run build:site`.

`Base.astro` n'ajoute le script `beacon.min.js` que si `site.cloudflareToken` n'est pas vide : sans token,
rien n'est chargé. La mesure Cloudflare fonctionne sans cookie, comme l'annonce la politique de
confidentialité. Après le build, vérifier que `backend/hosting/site/index.html` contient `cloudflareinsights`,
puis republier.

## 7. Avant le lancement

Éléments à fournir ou à valider par le propriétaire (spec §12) :

1. Achat de `novaskul.com` (et vérification de marque OAPI).
2. Numéro WhatsApp professionnel (`whatsappNumber` dans `site/src/config/site.ts`) et e-mail de réception
   des demandes (`NOTIFY_EMAIL`).
3. Montants réels des paliers : les valeurs actuelles sont des exemples (`defaultPricing` dans
   `packages/pricing/src/config.ts`).
4. Validation ou remplacement des chiffres marqués `À VALIDER`.
5. Relecture juridique des mentions légales, de la politique de confidentialité et des CGV, et
   renseignement des champs `[À COMPLÉTER : …]` (raison sociale, RCCM, NIU, adresse).
6. Compte Resend (clé API, puis vérification du domaine) et compte Cloudflare (token, facultatif).
7. Captures ou maquettes réelles de l'application, si souhaité (sinon les visuels sont des maquettes
   stylisées).

Mobile Money : `site.mobileMoneyLive` (dans `site/src/config/site.ts`) vaut `false`, ce qui masque toute
mention de MTN MoMo et d'Orange Money. Ne passer à `true` que lorsque le paiement Freemopay est réellement
en ligne (sous-projet 4).

### Contrôle automatique

```bash
npm run check:launch --workspace site
```

Le script parcourt `site/src/**/*.ts` et `site/src/**/*.astro` et affiche, sous la forme `fichier:ligne`,
chaque occurrence de `À VALIDER`, de `[À COMPLÉTER : …]` (un champ légal encore vide) et du numéro WhatsApp
fictif `237000000000`. Code de sortie 1 s'il en reste, 0 sinon : le lancement est prêt quand la commande
affiche « rien à signaler ». Une citation du format dans un commentaire (`[À COMPLÉTER : …]`) n'est pas
comptée. Pour valider un chiffre, retirer le commentaire `// À VALIDER : …` après vérification.

## 8. Points à décider

- Confidentialité côté application : les enseignants peuvent aujourd'hui lire `totalPaid` et `balanceDue` de
  leurs élèves (champs stockés sur le document élève). Décision produit à prendre plus tard ; cela ne
  concerne pas le site vitrine.

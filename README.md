# Novaskul

Gestion d'établissements scolaires : élèves, paiements, notes, présences et bulletins.

## Où tourne la production

| Partie | Hébergement | Détail |
|---|---|---|
| Front : site vitrine, application école, super-admin | **Firebase Hosting** | `novaskul.web.app` (application école sous `/app`), `nova-aura-admin.web.app` |
| Comptes et base de données | **Firebase** Auth et Firestore (offre gratuite) | projet `nova-aura` |
| Backend (API) | **Render**, service `novaskul-api` | `https://novaskul-api.onrender.com`, code de `backend/functions/`, relié au dépôt GitHub |
| Fichiers : bulletins PDF, logos, scans | **Supabase Storage** | compartiment privé `novaskul` |

**Cloud Functions et Cloud Storage de Firebase ne sont plus utilisés.** La facturation du projet
est désactivée : les anciennes Cloud Functions répondent en erreur 500.

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `admin-school/` | Application des établissements (React, Vite) |
| `super-admin/` | Application de l'éditeur (React, Vite) |
| `site/` | Site vitrine (Astro) |
| `packages/` | Code partagé : interface (`ui`) et tarifs (`pricing`) |
| `backend/functions/` | Fonctions métier et serveur Render (`server.js`) |
| `backend/` | Règles et index Firestore, configuration Hosting |
| `render.yaml` | Description du service Render |

Détails : [backend/README.md](backend/README.md), [site/README.md](site/README.md),
[FRONTEND-INTEGRATION-GUIDE.md](FRONTEND-INTEGRATION-GUIDE.md).

## Déployer

Le backend et le front se déploient **séparément** : un push sur GitHub ne met pas le front à jour.

### Backend (Render)

Render reconstruit le service à chaque push sur la branche choisie dans le tableau de bord
(Settings > Build & Deploy), tant que l'option Auto-Deploy est active. Avec `rootDir:
backend/functions`, seuls les changements de ce dossier déclenchent un déploiement ; sinon,
utiliser « Manual Deploy ».

Les variables d'environnement se règlent dans Render, jamais dans le dépôt
(liste dans [backend/README.md](backend/README.md#variables-denvironnement-render)).

Vérifier après chaque déploiement : <https://novaskul-api.onrender.com/healthz> doit répondre
`{"ok":true,...}`.

### Front (Firebase Hosting)

**L'adresse du serveur Render doit être donnée au moment de la construction.** Sans elle, la
construction réussit mais l'application appelle les Cloud Functions, et plus rien ne marche
(inscriptions, paiements, bulletins).

Depuis la racine, en PowerShell :

```powershell
$env:VITE_API_URL = "https://novaskul-api.onrender.com"
$env:PUBLIC_LEAD_ENDPOINT = "https://novaskul-api.onrender.com/http/submitDemoRequest"
npm ci
npm run build:all
```

Contrôler **avant de publier** que les trois constructions contiennent bien l'adresse : la commande
doit lister au moins un fichier pour le site, un pour l'application école et un pour le super-admin.

```powershell
Get-ChildItem backend/hosting -Recurse -Include *.js,*.html | Select-String -SimpleMatch "novaskul-api.onrender.com" -List | Select-Object Path
```

Puis publier :

```powershell
cd backend
firebase deploy --only "firestore:rules,firestore:indexes,hosting"
```

Ne pas ajouter `functions` ni `storage` à cette commande : ils exigent la facturation.

La construction réécrit parfois des fichiers de configuration suivis par git (`tailwind.config`,
`vite.config` en `.js` et `.d.ts`) : vérifier `git status` et les restaurer.

## Limites de l'offre gratuite

- Le serveur Render **s'endort après 15 minutes** sans requête. La première action suivante peut
  prendre près d'une minute, et le navigateur abandonne par défaut au bout de 70 secondes. Un appel
  de `/healthz` toutes les 10 minutes (cron-job.org par exemple) le garde éveillé.
- **512 Mo de mémoire** : la génération des bulletins PDF (Chromium) est le point fragile.
- La confirmation des bulletins d'une classe attend jusqu'à 310 secondes côté navigateur.

## Quand « ça bloque » chez un établissement

1. `/healthz` répond-il ? Sinon, voir les journaux du service dans Render.
2. Dans le navigateur (F12 > Réseau), les appels partent-ils vers `onrender.com` ? S'ils partent
   vers `cloudfunctions.net`, le front a été construit sans `VITE_API_URL` : reconstruire et
   republier.
3. Appels refusés depuis une nouvelle adresse : l'ajouter à `APP_ORIGINS` dans Render.
4. Erreur sur un bulletin : chercher `/call/generateBulletinPDF` ou
   `/call/confirmAndStoreBulletins` dans les journaux Render (mémoire dépassée, redémarrage).

## Développer en local

```powershell
npm ci
npm run dev:admin-school
```

En développement, les applications se branchent sur les émulateurs Firebase : voir
[backend/README.md](backend/README.md#émulateurs--développement-local).

Tests : `npm test` à la racine et dans `backend/functions/`.

# Novaskul — vision SaaS et découpage en sous-projets

Date : 2026-10-18 · Statut : validé en brainstorming, référence commune aux 4 sous-projets.

Ce document fixe les décisions transverses prises avant d'écrire la spec du premier sous-projet
(site vitrine, `2026-10-18-novaskul-site-vitrine-design.md`). Chaque sous-projet a ensuite sa
propre spec et son propre plan d'implémentation, qui doivent rester cohérents avec ce qui suit.

## Objectif

Transformer l'ERP scolaire existant (`admin-school`, `super-admin`, `backend/`) en un produit
SaaS vendu sous la marque **Novaskul** (domaine visé : `novaskul.com`), que les établissements
peuvent acheter **par morceaux** : une école qui ne veut que les bulletins ne doit pas payer ni
voir la comptabilité.

## Décisions validées

| Sujet | Décision |
|---|---|
| Marque | **Novaskul** (« skul » = école en pidgin camerounais), domaine `novaskul.com` (à acheter ; aucun enregistrement DNS constaté le 2026-10-18, disponibilité à confirmer chez un registrar). Dépôt de marque à vérifier auprès de l'OAPI. |
| Offre | Un **socle** toujours inclus (établissement, classes, matières, élèves, inscriptions, enseignants) + **3 espaces** vendus à la carte : **Pédagogie** (notes, scanner IA, fiches vierges, corrections, bulletins PDF + QR), **Finances** (frais de scolarité, encaissements, reçus, retards, comptabilité, salaires, rapports), **Pilotage** (tableau de bord, statistiques, effectifs, résultats, tendances). |
| Interface « à la Canva » | **Une seule application** école (`app.novaskul.com`) avec un écran d'accueil d'espaces (lanceur) ; chaque espace a sa propre navigation et sa couleur, un sélecteur permet de passer de l'un à l'autre sans se reconnecter ; code chargé à la demande par espace. Rejeté : une application par espace (session Firebase non partagée entre sous-domaines, maintenance triplée). |
| Tarification | **Paliers de taille** (nombre d'élèves) × espaces choisis. Palier **Découverte ≤ 50 élèves : gratuit, 3 espaces inclus**. Remise pack 3 espaces. Montants réglables (dans un fichier de config au sous-projet vitrine, puis dans le super-admin au sous-projet licences). |
| Durée | **Trimestre ou année scolaire**, remise sur l'année. |
| Paiement | **Freemopay** (Mobile Money) : débit validé par l'école sur son téléphone → licence activée automatiquement ; **les frais de transaction sont à la charge du client** (ajoutés au prix) ; **reversement automatique** des fonds encaissés vers le compte du propriétaire. Aucun code Freemopay réutilisable trouvé dans `vcstores` (le dossier `vcstores-functions/functions` ne contient que `node_modules`) : l'intégration partira de la documentation officielle. |
| Renouvellement | **Manuel** : rappels avant échéance, l'école repaie elle-même. Pas de prélèvement récurrent. |
| Essais | Accordés **manuellement par le superadmin**, à l'école et pour la durée de son choix. |
| Inscription | **Auto-inscription** de l'école depuis le site (inverse de la règle actuelle « jamais d'auto-inscription » du README backend — à revoir au sous-projet paiement). |
| Langues | **FR + EN dès le départ**, sur la vitrine comme dans l'application. Les bulletins restent bilingues comme aujourd'hui. |
| Écoles existantes | Proposé : elles conservent les 3 espaces jusqu'à la fin de l'année scolaire en cours, puis basculent sur le système de licences ; ajustable école par école. À confirmer au sous-projet licences. |

## Identité visuelle (commune vitrine + applications)

- Direction **claire et premium** (fond blanc, grande typographie, beaucoup d'air).
- Couleur de marque **vert jade** `#12B76A` (gamme complète dans la spec vitrine), étoile **jaune**
  `#F5B700` (clin d'œil à l'étoile du drapeau camerounais = la « nova »).
- Logo **« espaces modulaires »** : grille 2×2 de carrés arrondis en trois tons de jade, le
  quatrième remplacé par l'étoile jaune ; wordmark `nova` + `skul` (ce dernier en jade).
- Police unique Inter (déjà celle de `packages/ui`).

## Découpage et ordre de réalisation

Ordre choisi : **vitrine d'abord** pour commencer à vendre au plus tôt (bouton « Demander une
démo » en attendant le paiement en ligne).

1. **Site vitrine** (`site/`, Astro, FR/EN) + formulaire de démo + page « Prospects » du
   super-admin. → spec `2026-10-18-novaskul-site-vitrine-design.md`.
2. **Licences & modules** : modèle de données des espaces/paliers/licences/essais sur
   `/schools/{id}`, verrouillage côté backend (garde par espace dans les Cloud Functions et les
   règles Firestore) et frontend, gestion des paliers, prix et essais dans le super-admin. Les
   prix quittent alors `packages/pricing/config` pour Firestore, la fonction de calcul reste.
3. **Espaces à la Canva** : lanceur d'espaces, découpage de `admin-school` en espaces, refonte
   visuelle, passage des applications au jade (avec un vert « succès » distinct de la marque).
4. **Paiement Freemopay & inscription en ligne** : auto-inscription, paiement, webhook,
   activation automatique, reversement, rappels de renouvellement ; la vitrine passe de
   « Demander une démo » à « Commencer ».

Chaque sous-projet suit le cycle spec → plan → implémentation.

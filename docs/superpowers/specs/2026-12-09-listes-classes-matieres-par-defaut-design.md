# Novaskul : classes et matières proposées par défaut selon le profil de l'école

Date : 2026-12-09 · Statut : **à valider par le propriétaire.**

## 1. Intention

À la rentrée, une école saisit aujourd'hui ses classes une par une (nom et niveau en texte libre),
puis les matières de chaque classe une par une (nom, coefficient, catégorie). Pour 15 classes de
10 à 12 matières, c'est près de 200 saisies. Le propriétaire veut qu'une école **trouve une liste
toute prête, conforme au système éducatif camerounais et à son profil**, qu'elle **ajuste**
(cocher/décocher, renommer, ajouter, changer les coefficients) avant d'enregistrer. Objectif :
remplir beaucoup plus vite.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Connaître le profil pédagogique de l'école : sections (francophone, anglophone, ou les deux =
  bilingue) et, pour le secondaire, enseignements (général, technique, ou les deux).
- Créer **plusieurs classes d'un coup** à partir des niveaux du profil, avec leurs matières par
  défaut, ajustables avant l'enregistrement.
- Proposer la liste par défaut aussi à la création d'**une seule** classe et sur une classe
  **existante** (carte « Matières »).

**Non-objectifs (cette version)**
- Spécialités de l'enseignement technique (comptabilité, électrotechnique…) : seul le tronc commun
  est fourni, plus une ligne « Matières professionnelles » à préciser. Ajoutées plus tard à la
  demande.
- Enseignement supérieur : aucune liste ; l'écran actuel reste inchangé pour ces écoles.
- Édition du catalogue par le superadmin (catalogue stocké dans Firestore) : possible plus tard.
- Affectation des enseignants aux matières pendant la création en lot.

**Anti-objectifs (échec même si « ça marche »)**
- Une création en lot qui échoue au milieu et laisse des classes à moitié remplies.
- Des doublons silencieux (deux « 6e A », deux « Mathématiques » dans une classe).
- Des coefficients présentés comme officiels au point près : ce sont des valeurs de départ
  réalistes, modifiables, à relire par le propriétaire avant la mise en ligne.
- Allonger l'inscription au point de la rendre pénible.

## 3. Approches envisagées

| | Approche | Compromis |
|---|---|---|
| **1 (retenue)** | Catalogue = fichier de données dans `admin-school` ; nouvelle action serveur de création en lot (une écriture groupée, tout ou rien). | Rapide à livrer et à tester ; corriger un coefficient demande un redéploiement de l'app. |
| 2 | Catalogue dans Firestore, éditable dans `super-admin`. | Corrections sans redéploiement, mais deux fois plus de travail (écran d'édition, règles, chargement) pour des listes qui changent rarement. Pourra suivre la 1 sans rien jeter. |
| 3 | Catalogue dans l'app, création par appels `createClass` / `createSubject` successifs. | ~165 appels pour 15 classes, lent sur connexion mobile, et une coupure laisse des classes à moitié remplies : écartée. |

**Choix du propriétaire : 1.**

## 4. Décisions du propriétaire

- Le profil est demandé **à l'inscription**.
- Une école peut être **bilingue** : géré intelligemment (§5).
- Création des classes **en lot** (cocher les niveaux, nombre de divisions), en gardant l'ajout
  d'une seule classe.
- Technique : **tronc commun seulement** dans cette version.

## 5. Profil pédagogique de l'école

Nouveaux champs sur `schools/{schoolId}` :

- `sections`: tableau non vide de `'francophone' | 'anglophone'`. Les deux cochées = bilingue.
- `enseignements`: tableau non vide de `'general' | 'technique'` (secondaire seulement ; absent
  pour le primaire, qui est toujours général).

**Bilingue : le sous-système appartient à la classe, pas à l'école.** Les niveaux francophones et
anglophones ne se recouvrent pas (SIL…CM2 / Class 1…6 ; 6e…Tle / Form 1…Upper Sixth) : choisir le
niveau suffit à connaître la section, donc la liste de matières. Une école bilingue voit les deux
séries de niveaux, groupées par section ; une école d'une seule section ne voit que la sienne.

**Inscription (`admin-school/src/pages/Signup.tsx`, `signupValidation.js`).** Quand le type est
primaire ou secondaire, deux groupes de cases apparaissent sous le type : « Sections » (Francophone
/ Anglophone, au moins une) et, pour le secondaire, « Enseignement » (Général / Technique, au moins
un). Francophone et Général sont pré-cochés pour ne pas ralentir. Le serveur valide et enregistre
ces champs. `superadmin/createSchool` les accepte en option.

**Écoles déjà inscrites (sans profil).** La première fois qu'elles ouvrent une liste proposée, une
petite étape « Votre établissement » pose les mêmes questions et enregistre la réponse. Le profil
reste modifiable depuis cet écran (lien « Modifier le profil »).

## 6. Catalogue (`admin-school/src/lib/curriculum/`)

Données TypeScript pures, testées avec vitest.

- **Niveau** : `id` stable (ex. `fr-sec-gen-2ndeC`), `label` (« 2nde C »), `section`,
  `enseignement`, `cycle` (maternelle, primaire, 1er cycle, 2nd cycle), `order`, et la clé de la
  liste de matières.
- **Matière proposée** : `name`, `coefficient`, `category` (sert déjà au regroupement par domaine
  des bulletins primaires).
- Fonctions : `levelsForSchool(type, profile)` → niveaux groupés ; `defaultSubjects(levelId)`.

Contenu :

| Profil | Niveaux |
|---|---|
| Primaire francophone | Maternelle (Petite, Moyenne, Grande section), SIL, CP, CE1, CE2, CM1, CM2 ; matières par domaine du curriculum (langues, sciences et technologie, sciences humaines, arts, EPS…) |
| Primaire anglophone | Nursery 1, Nursery 2, Class 1 à Class 6 ; équivalents anglophones par domaine |
| Secondaire général francophone | 6e, 5e, 4e, 3e ; 2nde A, 2nde C ; 1ère A, 1ère C, 1ère D ; Tle A, Tle C, Tle D. Coefficients par série. |
| Secondaire général anglophone | Form 1 à Form 5 ; Lower Sixth et Upper Sixth en combinaisons Arts, Science, Commercial |
| Technique (fr/an) | Francophone : 1ère à 4e année, 2nde, 1ère, Tle ; anglophone : Form 1 à 5, Lower/Upper Sixth. Tronc commun + « Matières professionnelles (à préciser) ». |

Les niveaux absents (Tle E, TI, séries rares) s'ajoutent via « Autre niveau » (nom libre, liste
de matières du niveau le plus proche ou vide).

## 7. Parcours utilisateur (application école, staff pédagogique)

### 7.1 Créer les classes de l'année (en lot)

Depuis « Classes » : bouton **« Créer plusieurs classes »** (et dans l'état vide, en premier).

1. **Niveaux.** Les niveaux du profil, groupés par section puis cycle, chacun avec un compteur de
   divisions (0 par défaut, boutons − / +). En bas : « 14 classes seront créées ».
2. **Ajustement.** Une section repliable par niveau coché :
   - noms des classes générés et modifiables (« 6e A », « 6e B » ; un seul : « 6e » ; niveaux à
     série : « 2nde C1 », « 2nde C2 ») ;
   - pension annuelle du niveau (facultative, appliquée à ses divisions) ;
   - liste des matières du niveau : case à cocher, nom, coefficient, catégorie, tous modifiables ;
     « Ajouter une matière ». La liste vaut pour toutes les divisions du niveau.
3. **Enregistrer.** Un seul appel ; toast « 14 classes créées ». En cas d'erreur (nom déjà pris,
   trop d'éléments), rien n'est créé et le message dit quoi corriger.

### 7.2 Une seule classe

Le formulaire actuel garde nom, titulaire et pension ; le champ « Niveau » devient une liste des
niveaux du profil (plus « Autre »). Choisir un niveau pré-remplit le nom s'il est vide et affiche
la liste de matières à ajuster ; la classe est créée avec ses matières en un appel.

### 7.3 Classe existante

Carte « Matières » : bouton **« Proposer la liste par défaut »**. Le niveau est celui de la classe
(`levelId`) ; à défaut, on le choisit. Les matières déjà présentes (même nom, sans tenir compte des
accents et de la casse) apparaissent cochées et grisées « déjà présente » ; seules les nouvelles
cochées sont ajoutées.

## 8. Serveur (`configureClassSubjects`)

Nouvelles actions, logique de validation dans un module pur `lib/classBatch.js` testé avec
`node:test` :

- `createClassesBatch` `{ classes: [{ name, level, levelId?, section?, tuitionAmount?, subjects:
  [{ name, coefficient, category }] }] }` : noms non vides et uniques (entre eux et avec les classes
  existantes, sans casse ni accents), coefficients entre 0,5 et 20, au plus 30 matières par classe
  et 450 écritures en tout ; tout est écrit dans **un seul lot Firestore** (tout ou rien). Les
  classes ont `effectif: 0`, `order` des matières selon la liste.
- `createClass` accepte en plus `levelId`, `section` et `subjects` (même validation).
- `addSubjectsBatch` `{ classId, subjects }` : ignore côté serveur les noms déjà présents, ajoute
  les autres à la suite (`order`), en un lot.
- `setSchoolProfile` `{ sections, enseignements }` : met à jour le profil (admin d'école).

Les actions existantes restent inchangées.

## 9. Tests

- vitest : intégrité du catalogue (chaque niveau a une liste, coefficients > 0, pas de doublon de
  nom, ids uniques), `levelsForSchool` selon profil (bilingue, technique, primaire), nommage des
  divisions, détection des matières déjà présentes ; parcours en lot du composant si l'outillage
  de tests de composants existe déjà.
- node:test : `classBatch` (validation, doublons, limites), `signupValidation` (sections et
  enseignements), `handleSignup` enregistre le profil.

## 10. Laissé au développeur

Découpage des composants, libellés exacts, présentation mobile (une colonne, sections
repliables), ordre exact des matières dans chaque liste.

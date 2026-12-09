# Novaskul : inscription d'une classe à partir d'une liste, et repère « R » des redoublants

Date : 2026-12-09 · Statut : **à valider par le propriétaire.**

## 1. Intention

Aujourd'hui, l'admin d'une école inscrit les élèves un par un (saisie manuelle ou photo d'acte de
naissance lue par Gemini). À la rentrée, une école a déjà ses listes de classe : photo d'une liste
papier, fichier Word ou fichier Excel. Le propriétaire veut qu'on puisse **inscrire toute une
classe d'un coup à partir de ce fichier**, Gemini transformant la liste en JSON exploitable.

En complément, un **petit « R »** doit signaler les redoublants dans toutes les listes d'élèves, pour
que l'enseignant et le surveillant les repèrent sans ouvrir chaque fiche.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Déposer un fichier (image JPEG/PNG/WebP, PDF, Word `.docx`, Excel `.xlsx`/`.xls`/`.csv`) pour une
  classe et obtenir la liste des élèves extraite.
- Relire et corriger cette liste avant toute écriture, puis inscrire les élèves retenus en une fois.
- Respecter le quota d'élèves de l'école (palier Découverte : 50).
- Afficher « R » à côté du nom de chaque redoublant dans les listes.

**Non-objectifs (cette version)**
- Plusieurs classes dans un même fichier (colonne « classe ») : plus tard.
- Import des parents / téléphones, des frais déjà payés, des photos d'élèves.
- Détection des doublons avec des élèves déjà inscrits au-delà d'un simple avertissement (§5.4).
- Ancien format Word `.doc` (binaire) : refusé avec un message demandant `.docx` ou un PDF.

**Anti-objectifs (échec même si « ça marche »)**
- Écrire en base des élèves que l'admin n'a pas vus et validés.
- Dépasser le quota, même partiellement, ou créer des matricules en double.
- Un import qui échoue au milieu et laisse la moitié de la classe inscrite sans que l'admin le sache.

## 3. Approches envisagées

| | Approche | Compromis |
|---|---|---|
| **A (retenue)** | Tout passe par Gemini. Le serveur convertit d'abord Word et Excel en texte, puis Gemini lit tous les formats et renvoie le même JSON. | Un seul chemin à maintenir ; tolère les listes mal rangées (colonnes fusionnées, nom et prénom dans la même case, titres au milieu). Coûte un appel Gemini par import (de l'ordre du centime) et peut mal lire : le tableau de vérification rattrape les erreurs. |
| B | Excel lu directement sans IA ; Gemini seulement pour images, PDF et Word. | Excel gratuit et exact, mais il faut deviner ou faire choisir les colonnes ; fragile sur les Excel « faits main » ; deux chemins à maintenir. |
| C | Conversion Word/Excel dans le navigateur. | Alourdit l'application école sur des téléphones modestes, sans rien gagner : écarté. |

**Choix du propriétaire : A.**

## 4. Parcours utilisateur (application école, rôle admin d'école)

Nouvelle page **« Importer une liste »**, accessible depuis la liste des élèves (bouton à côté de
« Inscrire un élève ») et depuis le détail d'une classe (classe alors présélectionnée).

1. **Classe et fichier.** Choisir la classe (liste déroulante), puis déposer ou photographier le
   fichier. Rappel des formats acceptés et de la taille maximale (10 Mo).
2. **Lecture.** Indicateur « Lecture de la liste… » (Gemini peut prendre 10 à 40 s).
3. **Vérification.** Tableau éditable, une ligne par élève :
   case à cocher (inclure) · Nom · Prénom · Sexe (M/F/–) · Date de naissance (facultative) ·
   Redoublant (interrupteur) . Les lignes dont `confidenceScore < 0,7` ou sans nom/prénom sont
   surlignées et décochées par défaut tant qu'elles ne sont pas corrigées. On peut ajouter une
   ligne vide ou en supprimer une.
   En tête : « 32 élèves trouvés · 18 places restantes sur votre palier ». Si les lignes cochées
   dépassent les places restantes, le bouton est désactivé et un message invite à décocher des
   lignes ou à demander une hausse de quota (renvoi vers la demande de démo).
   Les lignes dont nom + prénom correspondent déjà à un élève inscrit dans l'école portent un
   avertissement « Déjà inscrit ? » (non bloquant).
4. **Inscription.** Bouton « Inscrire N élèves ». Résultat : « N élèves inscrits dans 6e A », avec
   lien vers la classe. En cas de refus serveur, rien n'est inscrit et le tableau reste tel quel.

Sur mobile, le tableau devient une liste de cartes (même logique que la page Élèves actuelle).

## 5. Serveur (Cloud Functions)

### 5.1 Dépôt du fichier
Le client dépose le fichier dans Storage sous
`schools/{schoolId}/studentImports/{uploaderUid}/{fileName}` (nouvelle règle Storage, calquée sur
`attendanceScans` : écriture par le personnel pédagogique de l'école, 10 Mo max, types listés en §2).

### 5.2 `extractStudentList` (nouvelle callable)
Entrée : `{ schoolId, storagePath, mimeType }`. Garde : `requirePedagogicalStaff` +
`loadActiveSchoolOrThrow`, chemin dans le dossier `studentImports` de l'école (même contrôle que
`extractRegistrationDocument`). Secret `GEMINI_API_KEY`, `timeoutSeconds: 120`.

1. Télécharge le fichier.
2. Selon le type :
   - image ou PDF : envoyé tel quel à Gemini (`inlineData`) ;
   - `.docx` : converti en texte avec **mammoth** (`extractRawText`, tableaux conservés ligne par ligne) ;
   - `.xlsx` / `.xls` / `.csv` : converti en CSV feuille par feuille avec **SheetJS** (`xlsx`).
   Le texte (tronqué à ~200 000 caractères) est envoyé à Gemini comme partie texte.
3. Appel Gemini (même client et même modèle que `services/visionAI.js`, nouvelle fonction
   `extractStudentList` dans ce service), `responseMimeType: application/json`, avec un
   `responseSchema` imposant :
   ```json
   { "students": [ { "nom": "string", "prenom": "string", "sexe": "M|F|null",
       "dateNaissance": "YYYY-MM-DD|null", "isRepeater": true, "confidenceScore": 0.9 } ] }
   ```
   Consignes du prompt : une ligne par élève ; ignorer titres, en-têtes, totaux et signatures ;
   nom de famille dans `nom` (souvent en MAJUSCULES dans les listes camerounaises), le reste dans
   `prenom` ; `isRepeater` vrai si la ligne porte « R », « Red. », « Redoublant(e) » ou une colonne
   équivalente cochée ; sexe déduit seulement s'il est écrit (colonne, « M/F », « G/F ») — jamais
   deviné d'après le prénom.
4. Normalise (espaces, casse des prénoms), retire les lignes vides, plafonne à 200 lignes.
5. Retourne `{ students, placesRestantes }` (calculé depuis `maxStudents - currentStudentCount`).
   Rien n'est écrit en base. Le fichier déposé est supprimé après lecture.

Sans clé Gemini : même message clair que l'existant (« lecture automatique non activée »).

### 5.3 `registerStudentsBatch` (nouvelle callable)
Entrée : `{ schoolId, classId, students: [{ nom, prenom, sexe, dateNaissance, isRepeater }] }`,
1 à 200 élèves. Garde : `requirePedagogicalStaff`. Validation : nom et prénom non vides.

**Une seule transaction Firestore** pour tout le lot (≤ 200 élèves → ≤ ~203 écritures, sous la
limite de 500) :
- lit école, classe, compteur de matricule ;
- refuse tout le lot si l'école n'est pas active, si la classe n'existe pas, ou si
  `currentStudentCount + N > maxStudents` (message : « Il reste X places, la liste en contient N. ») ;
- réserve N matricules d'un coup : nouvelle fonction `nextMatricules(transaction, db, schoolId,
  schoolCode, academicYear, count)` dans `lib/matricule.js` (une lecture puis une écriture du
  compteur ; l'actuelle `nextMatricule` ne peut pas être appelée N fois car Firestore interdit une
  lecture après une écriture dans une transaction) — `nextMatricule` devient `nextMatricules(..., 1)[0]` ;
- crée chaque élève avec les mêmes champs que `registerStudent` (`status: 'inscrit'`,
  `balanceDue` = frais de la classe, `parent: {}`, `registrationMethod: 'import_liste'`) ;
- incrémente `currentStudentCount` de N.

Tout ou rien : un échec n'inscrit personne. Après la transaction, `afterStudentWrite` est appelé
une fois pour la classe (serveur autonome) ; sur Firebase, `onStudentWritten` recalcule l'effectif.

`registrationMethod` accepte désormais `'import_liste'` (types front, libellé « Import de liste »
sur la fiche élève).

## 6. Repère « R » des redoublants

Petit badge rond « R » (texte 11 px gras, fond `brand-100`, texte `brand-800`, `title` et
`aria-label` « Redoublant(e) ») placé juste après le nom, via un composant partagé
`RepeaterBadge` dans `packages/ui`. Affiché quand `isRepeater` est vrai, dans :
- liste des élèves (`Students.tsx`, cartes mobiles et tableau) ;
- détail d'une classe (`ClassDetail.tsx`) ;
- saisie des notes (`enseignant/Notes.tsx`) et appel (`surveillant/Appel.tsx`) ;
- fiche de notes imprimée (`backend/.../pdf/gradeSheet.js`) : « (R) » après le nom.
Le tableau de vérification de l'import utilise l'interrupteur, pas le badge.

Les pages comptables (paiements) ne l'affichent pas : l'information n'y sert pas.

## 7. Contraintes

- Monorepo existant : React + Vite + Tailwind (`admin-school`, `packages/ui`), Cloud Functions Node
  (`backend/functions`), Firebase projet `nova-aura`, région et gardes existantes.
- Nouvelles dépendances backend : `mammoth`, `xlsx` (SheetJS). Aucune côté front.
- Coût : un appel Gemini par import ; la lecture d'une classe de 60 élèves reste de l'ordre du centime.
- Aucune donnée élève n'est conservée hors Firestore : le fichier déposé est supprimé après lecture.

## 8. Tests attendus

- `nextMatricules` : N matricules consécutifs, compteur avancé de N.
- `registerStudentsBatch` : lot accepté ; lot refusé au-delà du quota (personne inscrit) ; classe
  absente ; école suspendue ; validation des lignes.
- `extractStudentList` : conversion docx et xlsx en texte (fichiers de test), normalisation, Gemini
  simulé ; chemin hors dossier refusé.
- Front : affichage du badge quand `isRepeater` ; bouton désactivé au-delà du quota.

## 9. Laissé au constructeur

Découpage exact des composants de la page d'import, textes secondaires, ordre du prompt Gemini,
choix de `xlsx` vs `exceljs` si SheetJS pose problème d'installation, placement précis du bouton
d'accès dans le détail de classe.

## 10. Décisions prises par Claude (à vérifier par le propriétaire)

1. Une classe par fichier, choisie avant le dépôt.
2. Lot « tout ou rien » et refus si le quota est dépassé (plutôt qu'inscrire les premiers).
3. Lignes peu sûres décochées par défaut.
4. Fichier supprimé de Storage après lecture.
5. Plafond de 200 élèves par import, fichier de 10 Mo max, `.doc` refusé.
6. Badge « R » absent des pages de paiement.

# Périodes, bulletins de séquence et de trimestre, secrétaire pédagogique — conception

Date : 2026-12-09 · Statut : validée par l'utilisateur (« oui vas y »)

## Intention

Au Cameroun, l'année scolaire compte 3 trimestres de 2 séquences (T1 : séquences 1-2, T2 : 3-4,
T3 : 5-6). Les écoles éditent un bulletin à chaque séquence et un bulletin à chaque trimestre ; le
bulletin du 3e trimestre sert aussi de bilan annuel. Beaucoup d'écoles n'ont pas un compte par
enseignant : une ou deux personnes au secrétariat saisissent toutes les notes et les heures
d'absence. Novaskul doit coller à ce fonctionnement sans configuration préalable.

## État actuel (ce qui ne va pas)

- Aucune période n'est créée à l'inscription ; l'école doit les créer à la main.
- `bulletinTemplateConfig.sequencesParPeriode` est une liste unique pour toutes les périodes. Au
  secondaire elle vaut `seq1…seq6` : sous « 1er trimestre » l'enseignant voit les 6 séquences, et le
  bulletin du T1 fait la moyenne des 6 (titré « Bulletin Annuel »).
- Pas de bulletin de séquence.
- Notes : seuls l'enseignant affecté (classe + matière) et `admin_ecole` peuvent saisir ; la page
  `/notes` n'est ouverte qu'au rôle `enseignant`.
- Absences : appel journalier présent/absent seulement ; les cases d'absence du bulletin sont
  saisies à la main au moment de générer chaque bulletin.

## Objectifs

1. Périodes par défaut : 3 trimestres × 2 séquences, créés à l'inscription ; bouton pour les écoles
   existantes ; chaque période porte ses séquences.
2. Bulletins de séquence et de trimestre ; le bulletin du T3 ajoute moyenne annuelle, rang annuel et
   décision du conseil de classe.
3. Rôle « Secrétaire pédagogique » : saisie des notes (toutes classes/matières), fiches vierges, scan,
   heures d'absence par séquence, calcul et prévisualisation des bulletins.

## Non-objectifs

- Bulletin annuel séparé (le T3 en tient lieu).
- Fiches de notes à plusieurs séquences (une fiche = une séquence, inchangé).
- Lien automatique entre l'appel journalier et les heures d'absence.
- Semestres (le supérieur garde sa saisie libre de périodes).

## Anti-objectifs

- Déplacer ou réécrire les notes existantes (`grades` garde `periodId` + `sequenceKey`).
- Laisser le secrétariat confirmer des bulletins officiels (QR, stockage) : réservé à
  `admin_ecole` et `censeur`.
- Donner au secrétariat l'accès aux finances ou à la gestion du personnel.

## Approches considérées

1. **Séquences portées par chaque période (retenue).** Champ `sequences` sur chaque document
   `academicPeriods`. Notes inchangées ; le choix du trimestre filtre les séquences.
2. Chaque séquence devient une période. Rejetée : obligerait à migrer toutes les notes et casserait
   le regroupement par trimestre.
3. Déduire le trimestre de la position de la séquence dans la liste globale. Rejetée : fragile dès
   qu'une école renomme ou réordonne ses périodes.

## Conception

### Modèle de données

`schools/{id}/academicPeriods/{periodId}` gagne :

```
sequences: [{ key: 'seq1', label: 'Séquence 1' }, { key: 'seq2', label: 'Séquence 2' }]
```

Les clés restent uniques dans l'année (seq1…seq6), comme dans les notes déjà saisies.

Périodes par défaut (ids `t1`, `t2`, `t3`, ordre 1-3, type `trimestre`), dates indicatives calées
sur l'année scolaire de l'école (septembre → juin) :

| id | libellé | séquences |
|----|---------|-----------|
| t1 | 1er trimestre | seq1, seq2 |
| t2 | 2e trimestre | seq3, seq4 |
| t3 | 3e trimestre | seq5, seq6 |

Primaire : même découpage et mêmes libellés « Séquence 1 »…« Séquence 6 ». Supérieur : pas de
périodes par défaut.

Compatibilité : une période sans `sequences` retombe sur l'ancienne liste globale
`sequencesParPeriode` (aucune école existante ne casse). Le bouton « Créer les périodes par défaut »
n'apparaît que si l'école n'a aucune période ; une école qui a déjà `t1`/`t2`/`t3` (la démo) peut
« Compléter les séquences » : on ajoute `sequences` aux périodes existantes d'ordre 1-3 qui n'en ont
pas.

Heures d'absence : `schools/{id}/absenceHours/{studentId}_{periodId}_{sequenceKey}` =
`{ studentId, classId, periodId, sequenceKey, justifiees, nonJustifiees, enteredBy, enteredAt }`
(entiers 0-200).

Bulletins : le document `bulletins/{studentId}_{periodId}` reste le bulletin de trimestre ; un
bulletin de séquence est `bulletins/{studentId}_{periodId}_{sequenceKey}` avec `scope: 'sequence'`
et `sequenceKey`. Les bulletins de trimestre portent `scope: 'trimestre'`. Même chose pour les
documents de classe (`classBulletins`) s'ils existent.

### Calculs

- Bulletin de séquence : moyenne par matière = la note de la séquence ; moyenne générale pondérée,
  rang, profil de classe, appréciations, comme aujourd'hui mais sur une seule séquence.
- Bulletin de trimestre : moyenne par matière = moyenne des séquences du trimestre (une séquence
  sans note est exclue, règle actuelle) ; deux colonnes de notes.
- T3 (dernière période par `order`) : en plus, moyenne annuelle = moyenne des moyennes générales
  trimestrielles disponibles, rang annuel, profil annuel, et ligne « Décision du conseil de classe ».
  Les moyennes T1/T2 sont recalculées à partir des notes (pas lues dans d'anciens bulletins).
- Heures d'absence : séquence → celles de la séquence ; trimestre → somme des deux. Elles
  remplissent les champs `absencesJustifiees` / `absencesNonJustifiees` (secondaire) et
  `absencesTotales` / `absencesNJ` (primaire) ; une valeur saisie à la main dans l'écran Bulletins
  l'emporte.
- Libellé du bulletin : « Bulletin de la séquence 1 », « Bulletin du 1er trimestre », « Bulletin du
  3e trimestre et bilan annuel ». `bulletinScope` cesse de piloter le titre.

### Rôle secrétaire pédagogique

- Clé : `secretaire`, libellé « Secrétaire pédagogique ». Créé par `admin_ecole` dans Personnel
  (`createStaffAccount`), au primaire comme au secondaire.
- Serveur : nouveau garde `requireGradeEntry(auth, schoolId, classId, subjectId)` = admin_ecole,
  censeur, secrétaire : toujours ; enseignant : si affecté. Utilisé par `submitValidatedGrades`,
  `generateEmptyGradeSheet`, `processScannedGradeSheet`. `computeClassResults` et
  `generateBulletinPDF` acceptent aussi `secretaire` ; `confirmAndStoreBulletins` non.
- Nouvelle callable `submitAbsenceHours({ schoolId, classId, periodId, sequenceKey, entries:
  [{ studentId, justifiees, nonJustifiees }] })` : admin_ecole, censeur, surveillant général,
  secrétaire.
- Corrections : le secrétariat (comme la direction) écrase directement une note ; `enteredBy` et
  `enteredAt` tracent l'auteur. Les demandes de correction restent pour les enseignants.
- Règles Firestore : `isSecretaire(sid)` ; lecture des classes, matières, élèves, périodes, notes,
  bulletins et heures d'absence ; rien sur paiements, comptabilité, salaires, personnel.
- Application : espaces Établissement (lecture élèves/classes) et Pédagogie ; accueil `/notes`.
  `/notes` s'ouvre à admin_ecole, censeur et secrétaire avec un choix de classe/matière parmi toutes
  les classes (l'enseignant garde ses seules affectations). Nouvelle page `/absences` (saisie des
  heures par classe/trimestre/séquence) pour secrétaire, SG, censeur, admin. `/bulletins` s'ouvre au
  secrétaire sans le bouton de confirmation.

### Écrans

- Paramètres > Périodes : chaque période affiche ses séquences (libellés modifiables) ; bouton
  « Créer les périodes par défaut » ou « Compléter les séquences ».
- Notes : après le trimestre, la liste des séquences est celle de la période choisie.
- Bulletins : trimestre → type (« Séquence 1 », « Séquence 2 », « Trimestre ») → calculer →
  prévisualiser → confirmer (direction seulement). Au T3 le type trimestre est libellé
  « Trimestre et bilan annuel » et demande la décision du conseil par élève (champ existant).
- Absences : tableau élèves × (heures justifiées, non justifiées), enregistrement en lot.

## Laissé au constructeur

- Dates indicatives exactes des trimestres.
- Mise en page du bloc annuel sur le bulletin T3 (réutiliser le tableau existant
  `trimesterBreakdown` + colonne « Annuel »).
- Découpage interne des modules front.

## Tests attendus

node:test : périodes par défaut et complétion ; résolution des séquences d'une période (avec repli
sur la config globale) ; calculs séquence / trimestre / annuel (séquence manquante, élève sans note,
ex æquo) ; somme des heures d'absence ; garde `requireGradeEntry` par rôle ; `submitAbsenceHours`
(bornes, élève hors classe). vitest : choix des séquences selon la période, libellés de bulletin,
espaces et accueil du rôle secrétaire.

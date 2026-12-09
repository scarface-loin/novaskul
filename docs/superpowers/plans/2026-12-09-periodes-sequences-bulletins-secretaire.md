# Périodes, bulletins de séquence/trimestre, secrétaire pédagogique — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 3 trimestres × 2 séquences par défaut, bulletins de séquence et de trimestre (T3 = bilan annuel), rôle `secretaire` qui saisit notes et heures d'absence.

**Architecture:** Chaque document `academicPeriods` porte `sequences`. Les calculs (`gradeCalculations`) reçoivent la liste de séquences explicite et un éventuel groupe annuel ; les callables bulletins prennent `scope` + `sequenceKey`. Un garde `requireGradeEntry` ouvre la saisie au secrétariat ; une collection `absenceHours` alimente les cases d'absence.

**Tech Stack:** Firebase Functions v2 (CommonJS, node:test), Firestore rules, React 18 + Vite + vitest, `@nova-school/ui`.

**Spec:** `docs/superpowers/specs/2026-12-09-periodes-sequences-bulletins-secretaire-design.md`

## Global Constraints

- Textes en français ; commits `git -c user.name=stevesoft-dark -c user.email=pisciniaustrini@gmail.com commit`, message terminé par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ne jamais réécrire `grades` existantes ; ids de notes inchangés (`{studentId}_{subjectId}_{periodId}_{sequenceKey}`).
- Périodes par défaut : ids `t1,t2,t3`, libellés « 1er trimestre », « 2e trimestre », « 3e trimestre », séquences `seq1…seq6` libellées « Séquence 1 »…« Séquence 6 », 2 par trimestre ; primaire et secondaire ; rien pour le supérieur.
- Heures d'absence : entiers 0–200.
- Confirmation des bulletins : `admin_ecole` et `censeur` uniquement.
- Le secrétaire n'accède ni aux paiements, ni à la comptabilité, ni aux salaires, ni au personnel.
- Pas de déploiement sans accord de l'utilisateur.

## Review Focus

1. École existante dont les périodes n'ont pas `sequences` → repli sur `bulletinTemplateConfig.sequencesParPeriode` filtré : rien ne casse (test dans Task 1).
2. Bulletin T3 alors que T1/T2 n'ont aucune note → moyenne annuelle = moyenne des trimestres disponibles, jamais NaN (test Task 2).
3. Élève sans aucune note sur une séquence → moyenne `null`, non classé, pas d'exception (test Task 2).
4. Heures d'absence saisies pour un élève qui n'est pas dans la classe → refus (test Task 3).
5. Secrétaire qui appelle `confirmAndStoreBulletins` → `permission-denied` (test Task 4).

---

### Task 1: Périodes par défaut et séquences d'une période

**Files:**
- Create: `backend/functions/src/lib/academicPeriods.js`, `backend/functions/test/academicPeriods.test.js`
- Modify: `backend/functions/src/modules/academic/configureAcademicPeriods.js`, `backend/functions/src/modules/signup/signupSchool.js`, `backend/functions/src/modules/superadmin/createSchool.js`, `backend/scripts/seedDemo.js`

**Interfaces — Produces:**
- `defaultPeriods(schoolType, academicYear) -> Period[]` où `Period = {id,label,type:'trimestre',order,startDate,endDate,sequences:[{key,label}]}` ; `[]` pour `superieur`. `academicYear` « 2026-2027 » → T1 `2026-09-07`/`2026-12-18`, T2 `2027-01-04`/`2027-03-26`, T3 `2027-04-12`/`2027-06-25`.
- `periodSequences(period, config) -> {key,label}[]` : `period.sequences` si non vide, sinon `config.sequencesParPeriode` mappé `{key:s,label:s}`.
- `missingSequenceUpdates(periods) -> {id, sequences}[]` : pour les périodes d'ordre 1, 2, 3 sans `sequences`, les séquences par défaut du même ordre.
- `validateSequences(list) -> {ok, value}|{ok:false, message}` : 1–6 entrées, `key` `/^[a-z0-9]{1,12}$/`, libellé 1–40 car., clés uniques.
- `writeDefaultPeriods(batch, schoolRef, schoolType, academicYear)`.
- Actions callable `createDefaults` (refus si des périodes existent : « L'établissement a déjà des périodes. ») et `completeSequences` → `{updated: n}` ; `create`/`update` valident `data.sequences` si présent.

- [ ] Tests : `defaultPeriods('secondaire','2026-2027')` → 3 périodes, `t2.sequences.map(s=>s.key)` = `['seq3','seq4']`, `t1.startDate` = `'2026-09-07'` ; `defaultPeriods('superieur',…)` = `[]` ; `periodSequences({sequences:[]},{sequencesParPeriode:['seq1','seq2']})` → 2 entrées ; `missingSequenceUpdates([{id:'t1',order:1},{id:'t2',order:2,sequences:[…]}])` → 1 entrée `t1` ; `validateSequences` refuse doublon et liste vide.
- [ ] `npm test` → échec, puis implémentation, puis vert.
- [ ] Brancher : `signupSchool` (le `createSchool` des deps passe en `db.batch()` école + périodes), superadmin `createSchool` (même batch), `configureAcademicPeriods` (nouvelles actions), seed démo (`sequences` sur t1–t3).
- [ ] Commit `feat(periodes): trimestres et séquences par défaut`.

### Task 2: Calculs séquence, trimestre et bilan annuel

**Files:**
- Modify: `backend/functions/src/lib/gradeCalculations.js`, `backend/functions/src/modules/bulletins/loadClassData.js`
- Create: `backend/functions/test/gradeCalculations.test.js`

**Interfaces — Produces:**
- `computeClassResults({students, subjects, gradesMap, config, sequenceKeys, annual})` : `sequenceKeys: string[]` remplace `config.sequencesParPeriode` ; `annual` optionnel = `[{label, sequenceKeys}]` (les 3 trimestres). Avec `annual`, `computedResults.trimesterBreakdown` = un élément par trimestre et `computedResults.annual = {moyenneGenerale, rang, classProfileSnapshot}` où la moyenne annuelle = moyenne des moyennes trimestrielles non nulles. Sans `annual`, `trimesterBreakdown` = `[]`, `annual` = `null`. `gradesMap` contient toutes les clés de séquence nécessaires.
- `loadClassData(schoolId, classId, periodIds: string[])` → mêmes champs + `periods` (dans l'ordre), notes de toutes ces périodes.
- `bulletinPlan(periods, periodId, scope, sequenceKey, config) -> {sequenceKeys, sequenceLabels, annual, title, docSuffix}` dans `lib/academicPeriods.js` :
  - `scope 'sequence'` : `sequenceKeys=[sequenceKey]` (doit appartenir à la période, sinon `invalid`), `title` « Bulletin de la séquence N » (libellé), `docSuffix` `_${sequenceKey}`, `annual=null`.
  - `scope 'trimestre'` : séquences de la période ; `title` « Bulletin du {label} » ; si la période est la dernière par `order` et qu'il y en a 3 : `annual` = les 3 groupes et `title` « Bulletin du {label} et bilan annuel » ; `docSuffix` `''`.

- [ ] Tests (node:test, `computeClassResults` pur) : 2 élèves, 2 matières coef 2 et 1 ; séquence seule → moyenne = note pondérée ; trimestre → moyenne des 2 séquences, séquence manquante exclue ; ex æquo → rangs 1,1 ; élève sans note → `moyenneGenerale null`, `rang null` ; annuel avec T1/T2 vides → annuelle = moyenne T3 ; `bulletinPlan` : titre T3 « Bulletin du 3e trimestre et bilan annuel », séquence étrangère à la période refusée.
- [ ] Rouge → implémentation → vert. Commit `feat(bulletins): calculs de séquence, de trimestre et bilan annuel`.

### Task 3: Heures d'absence

**Files:**
- Create: `backend/functions/src/lib/absenceHours.js`, `backend/functions/src/modules/attendance/submitAbsenceHours.js`, `backend/functions/test/absenceHours.test.js`
- Modify: `backend/functions/src/modules/attendance/index.js`, `backend/functions/index.js` (export)

**Interfaces — Produces:**
- `validateAbsenceEntries(entries, classStudentIds:Set) -> {ok, value}|{ok:false, message}` : 1–200 entrées, entiers 0–200 (vide → 0), élève hors classe → message « Élève absent de cette classe : {id} ».
- `sumAbsenceHours(docs, sequenceKeys) -> Map<studentId,{justifiees,nonJustifiees}>`.
- `disciplineFromHours(hours, champsDiscipline, manual) -> object` : remplit `absencesJustifiees`/`absencesNonJustifiees` (secondaire) et `absencesTotales` (= somme)/`absencesNJ` (primaire) pour les champs présents dans `champsDiscipline` ; toute clé de `manual` non vide l'emporte.
- Callable `submitAbsenceHours({schoolId,classId,periodId,sequenceKey,entries})` → `{count}` ; rôles admin_ecole, censeur, surveillant_general, secretaire ; `sequenceKey` doit appartenir à la période ; doc `absenceHours/{studentId}_{periodId}_{sequenceKey}` avec `enteredBy`, `enteredAt`.

- [ ] Tests des trois fonctions pures (bornes, hors classe, somme sur 2 séquences, priorité de `manual`). Rouge → vert. Commit `feat(absences): heures d'absence par séquence`.

### Task 4: Rôle secrétaire pédagogique (serveur + règles)

**Files:**
- Modify: `backend/functions/src/config/constants.js` (`ROLES.SECRETAIRE='secretaire'`), `src/lib/errors.js`, `src/lib/teacherGuard.js`, `modules/teachers/createStaffAccount.js`, `modules/grades/{submitValidatedGrades,generateEmptyGradeSheet,processScannedGradeSheet}.js`, `modules/bulletins/{computeClassResults,generateBulletinPDF}.js`, `backend/firestore.rules`
- Create: `backend/functions/test/roleGuards.test.js`

**Interfaces — Produces:**
- `canEnterGrades(role, assignments, classId, subjectId) -> boolean` (pur) : admin_ecole/censeur/secretaire → vrai ; enseignant → affecté ; sinon faux. `requireGradeEntry(auth, schoolId, classId, subjectId)` l'utilise (lit `teachers/{uid}` seulement pour un enseignant).
- `requireBulletinPreparer(auth, schoolId)` : admin_ecole, censeur, secretaire. `requirePedagogicalStaff` inchangé (confirmation).
- `createStaffAccount` : rôles `censeur`, `surveillant_general`, `secretaire` ; au primaire seul `secretaire` est permis.
- Règles : `isSecretaire(sid)` ; lecture classes, matières, élèves, périodes, notes, bulletins, classBulletins, absenceHours, staffAccounts non ; rien sur paiements/comptabilité/salaires/staff. `absenceHours` lisible par isPedagogicalStaff, SG, secrétaire.

- [ ] Tests `canEnterGrades` (4 rôles × affecté/non affecté) et refus d'un rôle `secretaire` par `requirePedagogicalStaff` (lève `permission-denied`). Rouge → vert. Commit `feat(roles): secrétaire pédagogique`.

### Task 5: Callables bulletins par séquence et trimestre + gabarit

**Files:**
- Modify: `modules/bulletins/{computeClassResults,generateBulletinPDF,confirmAndStoreBulletins}.js`, `src/lib/pdf/bulletinHtml.js`
- Test: `backend/functions/test/bulletinHtml.test.js` (create)

**Interfaces — Consumes:** `bulletinPlan`, `loadClassData(periodIds)`, `computeClassResults`, `sumAbsenceHours`, `disciplineFromHours`.
**Produces:**
- Les trois callables acceptent `scope` (`'sequence'|'trimestre'`, défaut `'trimestre'`) et `sequenceKey`. Doc bulletin `bulletins/{studentId}_{periodId}{docSuffix}` avec `scope`, `sequenceKey|null`, `title`, `sequenceLabels`. `confirmAndStoreBulletins` filtre `where('scope','==',scope)` (+ `sequenceKey`) — pour les anciens docs sans `scope`, traiter l'absence comme `'trimestre'` en filtrant côté code ; PDF de classe `classBulletins/{classId}_{periodId}{docSuffix}`.
- Au moment de générer (prévisualisation et confirmation) : `discipline = disciplineFromHours(heures sommées sur sequenceKeys, config.champsDiscipline, discipline saisi)`.
- `buildBulletinHtml` lit `bulletin.title` et `bulletin.sequenceLabels` (repli sur l'ancien comportement si absents) ; colonnes de notes = `sequenceLabels` ; bloc récapitulatif annuel (trimestres + « Annuel ») seulement si `computedResults.annual`.

- [ ] Test : HTML d'un bulletin de séquence contient « Bulletin de la séquence 1 » et une seule colonne de note ; HTML T3 contient « bilan annuel » et « Annuel ». Rouge → vert. Commit `feat(bulletins): bulletins de séquence et de trimestre`.

### Task 6: Application — rôle, périodes, notes, absences, bulletins

**Files:**
- Modify: `admin-school/src/lib/{auth.tsx,types.ts,callables.ts,firestore.ts,espaces.tsx,espaces.test.tsx}`, `src/App.tsx`, `src/pages/admin-ecole/{NewStaff,BulletinSettings,Bulletins}.tsx`, `src/pages/enseignant/Notes.tsx`
- Create: `src/lib/periods.ts`, `src/lib/periods.test.ts`, `src/pages/shared/Absences.tsx`

**Interfaces — Produces:**
- `SchoolRole` += `"secretaire"` ; libellé « Secrétaire pédagogique ».
- `periods.ts` : `sequencesOf(period, config) -> {key,label}[]` (même règle que le serveur), `bulletinTypeOptions(period) -> {value:'sequence:seq1'|'trimestre', label}[]` (libellé trimestre « Trimestre » ou « Trimestre et bilan annuel » pour la dernière de 3 périodes).
- Callables : `createDefaultPeriods`, `completePeriodSequences`, `submitAbsenceHours`, paramètres `scope`/`sequenceKey` sur `computeClassResults`/`generateBulletinPDF`/`confirmAndStoreBulletins`.
- Routes : `/notes` → `["admin_ecole","censeur","secretaire","enseignant"]` (hors enseignant, la liste classe/matière couvre toutes les classes) ; `/absences` → admin_ecole, censeur, surveillant_general, secretaire ; `/bulletins` → DIRECTION + secretaire, bouton « Confirmer » masqué pour secretaire. `espacesForRole('secretaire')` = `['etablissement','pedagogie']`, `homeForRole('secretaire')` = `/notes`.
- Paramètres : séquences affichées et libellés modifiables par période ; bouton « Créer les périodes par défaut » (aucune période) ou « Compléter les séquences » (périodes sans séquences).
- Notes : la liste des séquences = `sequencesOf(période choisie)`.
- Absences : choix classe → trimestre → séquence ; tableau élèves × (justifiées, non justifiées) pré-rempli depuis `absenceHours` ; « Enregistrer ».
- Personnel : option « Secrétaire pédagogique » (seule option au primaire).

- [ ] vitest : `sequencesOf` (avec/sans `sequences`), `bulletinTypeOptions` (T1 → 3 options, T3 → libellé bilan annuel), espaces/accueil du secrétaire. Rouge → vert ; `npx tsc -b --noEmit` OK. Commit `feat(app): secrétaire, périodes, absences et types de bulletin`.

### Task 7: Vérification sur émulateurs

- [ ] Suites complètes : `cd backend/functions && npm test`, `cd admin-school && npx vitest run && npx tsc -b --noEmit`.
- [ ] Émulateurs (terminal intégré) + seed démo : (a) Paramètres montre T1 = Séquence 1-2 ; (b) enseignant : sous T1 seules seq1/seq2 ; fiche vierge OK ; (c) direction crée un secrétaire, qui saisit des notes 6e B maths seq2 et des heures d'absence ; (d) Bulletins 6e A : séquence 1 → aperçu titré « Bulletin de la séquence 1 » ; trimestre T1 → deux colonnes, heures sommées ; T3 → bloc annuel ; (e) secrétaire : pas de bouton Confirmer ni de Finances ; (f) nouvelle inscription → 3 trimestres créés.
- [ ] Commit final s'il reste des retouches.

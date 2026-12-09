# Classes et matières par défaut — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (mode natif, choix durable du propriétaire). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** proposer aux écoles des classes et matières par défaut selon leur profil (sections, enseignements), ajustables avant enregistrement, avec création en lot.

**Architecture:** catalogue TypeScript pur dans `admin-school/src/lib/curriculum/` ; le serveur ne connaît pas le catalogue, il valide et écrit en un seul lot Firestore (`lib/classBatch.js` pur + actions dans `configureClassSubjects`). Profil `sections`/`enseignements` sur `schools/{id}`, saisi à l'inscription ou une fois après.

**Tech Stack:** React 18 + Vite + Tailwind (`@nova-school/ui`), vitest 2 ; Firebase Functions v2 CommonJS, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-09-listes-classes-matieres-par-defaut-design.md`

## Global Constraints

- Tous les textes visibles en français (libellés anglophones des niveaux et matières anglophones en anglais).
- `sections` ⊂ `['francophone','anglophone']`, non vide ; `enseignements` ⊂ `['general','technique']`, non vide, secondaire seulement (absent pour primaire et supérieur).
- Coefficient de 0,5 à 20 ; au plus 30 matières par classe ; au plus 450 écritures par appel (1 par classe + 1 par matière) ; au plus 60 caractères par nom.
- Doublons comparés sans casse ni accents ni espaces superflues.
- Création en lot : un seul `db.batch()`, tout ou rien.
- Rien n'est déployé sans accord.

## Review Focus

- Nom de classe déjà existant (« 6e A » vs « 6E a ») : refus explicite qui le nomme, rien d'écrit → test dans Task 2.
- Matière vide ou coefficient « 0 » / texte dans l'écran d'ajustement : bouton désactivé ou erreur, jamais une matière sans nom → test Task 2 (serveur) + garde UI Task 6.
- École supérieure ou sans profil : aucune liste cassée ; supérieur garde l'écran actuel, sans profil passe par l'étape « Votre établissement » → test `levelsForSchool` Task 4.
- Ajout de la liste par défaut sur une classe qui a « Maths » et « Mathématiques » : seules les correspondances exactes (normalisées) sont grisées ; pas de suppression → test Task 4 + Task 2.
- Double clic sur « Enregistrer » : bouton en chargement, un seul appel ; un second appel est refusé par les doublons de noms → couvert par test doublon Task 2.

---

### Task 1: Profil pédagogique côté serveur (inscription + superadmin)

**Files:**
- Create: `backend/functions/src/lib/schoolProfile.js`
- Modify: `backend/functions/src/lib/signupValidation.js`, `backend/functions/src/lib/signupHandler.js`, `backend/functions/src/modules/superadmin/createSchool.js`
- Test: `backend/functions/test/schoolProfile.test.js`, `backend/functions/test/signupValidation.test.js`, `backend/functions/test/signupHandler.test.js`

**Interfaces:**
- Produces: `validateSchoolProfile(type, input) → { ok: true, value: { sections, enseignements? } } | { ok: false, fields: { sections?: 'required'|'invalid', enseignements?: 'required'|'invalid' } }` ; `SECTIONS`, `ENSEIGNEMENTS`. Pour `superieur` → `{ ok: true, value: {} }`. Dédoublonne, ordre canonique.

- [ ] Tests `schoolProfile.test.js` : primaire `{sections:['anglophone','francophone']}` → `value` `{ sections: ['francophone','anglophone'] }` sans `enseignements` ; secondaire sans enseignements → `fields.enseignements === 'required'` ; `sections: ['allemand']` → `'invalid'` ; `sections: []` → `'required'` ; supérieur → `value` `{}`.
- [ ] `validateSignup` : profil obligatoire pour primaire/secondaire (champs `sections`, `enseignements` dans `fields`) ; test d'une inscription secondaire valide qui renvoie `value.sections`/`value.enseignements`.
- [ ] `handleSignup` passe `sections` (et `enseignements` s'il existe) à `createSchool` ; test sur le `data` reçu par le faux `createSchool`.
- [ ] `superadmin/createSchool` : si `sections` fourni, valider avec `validateSchoolProfile` et enregistrer ; sinon ne rien écrire.
- [ ] `npm test` dans `backend/functions` : tout passe. Commit `feat(ecoles): profil sections et enseignements`.

### Task 2: Validation des lots de classes et matières (pur)

**Files:**
- Create: `backend/functions/src/lib/classBatch.js`
- Test: `backend/functions/test/classBatch.test.js`

**Interfaces:**
- Produces:
  - `normalizeName(s: string) → string` (minuscules, sans accents, espaces réduites).
  - `validateSubjects(list) → { ok: true, value: [{ name, coefficient, category }] } | { ok: false, error: string }` (catégorie par défaut `'autres'`, nom tronqué/nettoyé, doublons internes refusés).
  - `validateClassesBatch(classes, existingClassNames: string[]) → { ok: true, value: [{ name, level, levelId|null, section|null, tuitionAmount, subjects }], writes: number } | { ok: false, error: string }`.
  - `subjectsToAdd(existingSubjectNames: string[], subjects) → subjects filtrés` (ceux dont le nom normalisé n'existe pas).
  - `LIMITS = { maxSubjectsPerClass: 30, maxWrites: 450, maxName: 60, minCoef: 0.5, maxCoef: 20 }`.

- [ ] Tests : lot valide de 2 classes × 3 matières → `writes === 8` ; « 6E  a » quand « 6e A » existe → erreur contenant `6e A` ; deux classes du même nom dans le lot → erreur ; coefficient 0 ou 25 ou `'abc'` → erreur nommant la matière ; nom de matière vide → erreur ; 31 matières → erreur ; 40 classes × 12 matières (520 écritures) → erreur « en plusieurs fois » ; `subjectsToAdd(['Mathématiques'], [{name:'mathematiques'},{name:'SVT'}])` → seulement SVT ; liste de classes vide → erreur.
- [ ] Implémenter, `npm test` passe. Commit `feat(classes): validation des créations en lot`.

### Task 3: Actions serveur

**Files:**
- Modify: `backend/functions/src/modules/academic/configureClassSubjects.js`

**Interfaces:**
- Consumes: Task 1 `validateSchoolProfile`, Task 2 fonctions.
- Produces actions (appel `configureClassSubjects`) :
  - `createClassesBatch` `{ data: { classes } }` → `{ classIds: string[] }` ; lit les noms existants, valide, un `db.batch()` ; classe = `{ name, level, levelId, section, effectif: 0, classTeacherUid: null, tuitionAmount, tuitionInstallments: [] }` ; matières `{ name, coefficient, category, teacherUid: null, order: i }`.
  - `createClass` : accepte en plus `levelId`, `section`, `subjects` ; même batch ; garde le refus de doublon de nom.
  - `addSubjectsBatch` `{ classId, data: { subjects } }` → `{ added: number }` ; `order` à la suite du max existant.
  - `setSchoolProfile` `{ data: { sections, enseignements } }` → `{ ok: true }` ; `requireAdminEcole` en plus ; type lu sur l'école.
- [ ] Implémenter ; erreurs de validation via `invalidArgument(message)`.
- [ ] `node -e "require('./src/modules/academic/configureClassSubjects.js')"` charge sans erreur ; `npm test` passe. Commit `feat(classes): actions de création en lot et profil`.

### Task 4: Catalogue (front)

**Files:**
- Create: `admin-school/src/lib/curriculum/types.ts`, `levels.ts`, `subjects.ts`, `index.ts`
- Test: `admin-school/src/lib/curriculum/curriculum.test.ts`

**Interfaces:**
- Produces:
  - `type Section = 'francophone'|'anglophone'`, `type Enseignement = 'general'|'technique'`, `interface SchoolProfile { sections?: Section[]; enseignements?: Enseignement[] }`.
  - `interface Level { id: string; label: string; section: Section; enseignement: Enseignement; cycle: 'maternelle'|'primaire'|'premier_cycle'|'second_cycle'; order: number; seriesSuffix: boolean; subjectsKey: string }`.
  - `interface ProposedSubject { name: string; coefficient: number; category: string }`.
  - `needsProfile(school: { type; sections? }) → boolean` (primaire/secondaire sans `sections`).
  - `levelsForSchool(type, profile) → { section: Section; enseignement: Enseignement; label: string; levels: Level[] }[]` (vide pour supérieur).
  - `getLevel(id) → Level | undefined`, `defaultSubjects(levelId) → ProposedSubject[]` (copie).
  - `divisionNames(level: Level, count: number) → string[]` : 1 → `[label]` ; série → `label+'1'…` ; sinon `label+' A'…`.
  - `markExisting(existingNames: string[], proposed) → (ProposedSubject & { existing: boolean })[]` (même normalisation que le serveur).
- Contenu : celui du §6 de la spec. Catégories primaires = domaines (« Langues et littérature », « Sciences et technologie », « Sciences humaines et sociales », « Arts et culture », « Développement personnel » ; anglophone : « Languages », « Science and Technology », « Social Sciences », « Arts », « Personal Development »). Secondaire : « Lettres », « Sciences », « Sciences humaines », « Autres » (anglophone : « Languages », « Sciences », « Humanities », « Others »). Technique : tronc commun + `{ name: 'Matières professionnelles (à préciser)' | 'Professional subjects (to be specified)', coefficient: 6, category: 'Enseignement professionnel' }`.
- [ ] Tests : ids uniques ; chaque niveau a ≥ 3 matières (maternelle ≥ 3), coefficients dans [0,5 ; 20], pas de doublon normalisé par liste ; primaire bilingue → 2 groupes ; secondaire francophone général+technique → 2 groupes ; supérieur → `[]` ; `needsProfile` ; `divisionNames` (6e×2, 2nde C×2, 6e×1) ; `markExisting(['MATHÉMATIQUES'])`.
- [ ] `npx vitest run src/lib/curriculum` passe. Commit `feat(classes): catalogue camerounais des niveaux et matières`.

### Task 5: Types et callables (front)

**Files:**
- Modify: `admin-school/src/lib/types.ts` (`School.sections?`, `School.enseignements?`, `SchoolClass.levelId?`, `SchoolClass.section?`), `admin-school/src/lib/callables.ts`

**Interfaces:**
- Produces : `createClassesBatch({ schoolId, data: { classes: BatchClassInput[] } })`, `addSubjectsBatch({ schoolId, classId, data: { subjects: SubjectInput[] } })`, `setSchoolProfile({ schoolId, data: SchoolProfile })` ; `ClassInput` gagne `levelId?`, `section?`, `subjects?` ; `SignupSchoolInput` gagne `sections?`, `enseignements?`. `BatchClassInput = { name; level; levelId?; section?; tuitionAmount?; subjects: SubjectInput[] }`.
- [ ] `npm run typecheck` (admin-school) passe ; commit avec Task 6.

### Task 6: Composants d'ajustement et page de création en lot

**Files:**
- Create: `admin-school/src/components/curriculum/SubjectChecklist.tsx`, `admin-school/src/components/curriculum/SchoolProfileStep.tsx`, `admin-school/src/pages/admin-ecole/BatchClasses.tsx`
- Modify: routes (`/classes/nouvelles`) et `admin-school/src/lib/espaces.ts` (`routeMeta` « Créer plusieurs classes ») + son test ; `Classes.tsx` (bouton).

**Interfaces:**
- `SubjectChecklist({ items: EditableSubject[], onChange })` avec `EditableSubject = ProposedSubject & { checked: boolean; existing?: boolean; key: string }` ; ligne : case, nom, coefficient (number, step 0,5), catégorie, ligne grisée si `existing` ; bouton « Ajouter une matière ». Exporte `checkedSubjects(items) → SubjectInput[]` et `subjectsValid(items) → boolean` (nom non vide, coef dans les bornes) — testés en vitest dans `subjectChecklist.test.ts`.
- `SchoolProfileStep({ school, schoolId, onSaved })` : cases Sections / Enseignement, appelle `setSchoolProfile`.
- `BatchClasses` : si `needsProfile` → `SchoolProfileStep` ; sinon étape Niveaux (compteurs − / +) puis Ajustement (par niveau : noms, pension, `SubjectChecklist`), puis `createClassesBatch` ; succès → toast « N classes créées » et retour à `/classes`.
- [ ] Tests vitest `checkedSubjects`/`subjectsValid` et `routeMeta('/classes/nouvelles')` ; typecheck ; commit `feat(classes): création de plusieurs classes avec matières par défaut`.

### Task 7: Une classe, classe existante, inscription

**Files:**
- Modify: `admin-school/src/pages/admin-ecole/Classes.tsx` (Niveau = select des niveaux + « Autre », `SubjectChecklist`, `createClass` avec `subjects`), `ClassDetail.tsx` (`SubjectsCard` : « Proposer la liste par défaut » → niveau via `levelId` ou select, `markExisting`, `addSubjectsBatch`), `admin-school/src/pages/Signup.tsx` (cases Sections/Enseignement, pré-cochées Francophone/Général, erreurs `sections`/`enseignements`).
- [ ] typecheck + `npm test` (admin-school) passent ; commit `feat(classes): liste par défaut pour une classe et à l'inscription`.

### Task 8: Vérification sur émulateurs

- [ ] Copier `backend/functions/.env` depuis le worktree saas-platform-landing-licensing-1fe2e4 ; lancer les émulateurs (auth, firestore, functions) et `seedDemo.js` ; lancer admin-school.
- [ ] École démo (sans profil) : « Créer plusieurs classes » → étape profil → 5e ×2 + 1ère D ×1 → ajuster une matière → enregistrer → 3 classes avec matières.
- [ ] Classe 6e A : « Proposer la liste par défaut » → Français/Anglais/Maths grisées → ajouter → pas de doublon.
- [ ] Inscription d'une école bilingue secondaire → profil enregistré → niveaux des deux sections visibles.
- [ ] Tests complets backend + admin-school verts ; commit final.

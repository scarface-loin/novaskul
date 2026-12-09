# Import d'une liste d'élèves et repère « R » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** inscrire toute une classe à partir d'une photo, d'un PDF, d'un Word ou d'un Excel lu par Gemini, après relecture par l'admin, et signaler les redoublants par un « R » dans les listes.

**Architecture:** le client dépose le fichier dans Storage ; la callable `extractStudentList` le convertit (Word → texte avec mammoth, Excel → CSV avec SheetJS, image/PDF tels quels), l'envoie à Gemini et renvoie un JSON sans rien écrire. L'admin corrige le tableau, puis `registerStudentsBatch` inscrit tout le lot dans une seule transaction Firestore (tout ou rien, quota contrôlé, matricules réservés d'un coup). Un composant `RepeaterBadge` partagé affiche le « R ».

**Tech Stack:** Cloud Functions Node (`node:test`), `@google/genai`, `mammoth`, `xlsx` ; React + Vite + Tailwind, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-import-liste-eleves-design.md`

## Global Constraints

- Formats acceptés : JPEG, PNG, WebP, PDF, `.docx`, `.xlsx`, `.xls`, `.csv`. `.doc` refusé : « Ce format Word ancien n'est pas lu. Enregistrez le fichier en .docx ou en PDF. »
- Taille max 10 Mo ; 200 élèves max par import ; texte envoyé à Gemini tronqué à 200 000 caractères.
- Chemin de dépôt : `schools/{schoolId}/studentImports/{uploaderUid}/{fileName}` ; fichier supprimé après lecture.
- Lignes avec `confidenceScore < 0.7`, ou sans nom ou prénom : décochées par défaut.
- Quota : lot refusé en entier si `currentStudentCount + N > maxStudents`, message « Il reste X places, la liste en contient N. »
- `registrationMethod` : nouvelle valeur `'import_liste'`, libellé « Import de liste ».
- Sexe jamais deviné d'après le prénom ; `isRepeater` vrai pour « R », « Red. », « Redoublant(e) ».
- Badge « R » : texte 11 px gras, fond `brand-100`, texte `brand-800`, `title` et `aria-label` « Redoublant(e) » ; jamais sur les pages de paiement. Fiche de notes PDF : « (R) » après le nom.
- Tous les textes visibles en français.

## Review Focus

1. **Fichier Excel à plusieurs feuilles ou avec des lignes de titre** : toutes les feuilles sont envoyées, chacune précédée de `# Feuille : <nom>` ; testé en Task 2.
2. **Nom et prénom dans la même cellule (« MBARGA Awa Marie »)** : c'est à Gemini de les séparer ; la normalisation ne doit jamais vider un champ — testé en Task 2 (`normalizeStudentRows` garde une ligne dont seul `nom` est rempli, avec `prenom: ''`).
3. **Deux imports simultanés qui dépassent ensemble le quota** : la transaction relit l'école ; le second est refusé — couvert par la logique pure `checkBatchQuota` testée en Task 3, l'atomicité vient de la transaction.
4. **Liste sans aucun élève lisible (photo floue)** : `extractStudentList` renvoie `students: []` ; la page affiche « Aucun élève trouvé dans ce fichier. » au lieu d'un tableau vide — testé via `summarizeImport` en Task 5.
5. **Ré-import de la même classe** : avertissement « Déjà inscrit ? » non bloquant, comparaison sans accents ni casse — testé via `findDuplicates` en Task 5.

---

### Task 1: Réserver plusieurs matricules d'un coup

**Files:**
- Modify: `backend/functions/src/lib/matricule.js`
- Test: `backend/functions/test/matricule.test.js` (create)

**Interfaces:**
- Produces: `nextMatricules(transaction, db, schoolId, schoolCode, academicYear, count) -> Promise<string[]>` ; `nextMatricule(...)` garde sa signature et renvoie `(await nextMatricules(..., 1))[0]`.

- [ ] **Step 1: Write the failing test** — avec un faux `transaction` (`get` renvoie `{ exists: true, data: () => ({ value: 41 }) }`, `set` enregistré) et un faux `db.doc(path)` :
  - `nextMatricules(t, db, 's1', 'LBA', '2026-2027', 3)` → `['LBA-2627-00042', 'LBA-2627-00043', 'LBA-2627-00044']`, et `set` appelé **une seule fois** avec `{ value: 44 }`.
  - compteur absent (`exists: false`) → premier matricule `…-00001`.
  - `nextMatricule(...)` → `'LBA-2627-00042'`, `set` avec `{ value: 42 }`.
- [ ] **Step 2:** `cd backend/functions && npm test` → FAIL (`nextMatricules is not a function`).
- [ ] **Step 3:** implémenter `nextMatricules` (une lecture, une écriture du compteur) et réécrire `nextMatricule` dessus ; l'exporter.
- [ ] **Step 4:** `npm test` → PASS, tests existants compris.
- [ ] **Step 5: Commit** `feat(eleves): réserver plusieurs matricules dans une transaction`

### Task 2: Lecture d'une liste par Gemini (`extractStudentList`)

**Files:**
- Modify: `backend/functions/package.json` (dépendances `mammoth`, `xlsx`)
- Create: `backend/functions/src/lib/studentImport.js` (fonctions pures)
- Modify: `backend/functions/src/services/visionAI.js` (nouvelle fonction Gemini)
- Create: `backend/functions/src/modules/students/extractStudentList.js` (callable)
- Modify: `backend/functions/src/modules/students/index.js`
- Modify: `backend/storage.rules`
- Test: `backend/functions/test/studentImport.test.js`, `backend/functions/test/fixtures/liste-6eA.docx`

**Interfaces:**
- Produces:
  - `fileToGeminiInput(buffer, mimeType, fileName) -> Promise<{ kind: 'file', mimeType } | { kind: 'text', text }>` — lève `HttpsError('invalid-argument', <message .doc>)` pour `.doc` et pour tout type hors liste.
  - `normalizeStudentRows(rows) -> Array<{ nom, prenom, sexe: 'M'|'F'|null, dateNaissance: string|null, isRepeater: boolean, confidenceScore: number }>` — trim et espaces multiples réduits, `nom` en majuscules, `prenom` en casse « Awa Marie », `sexe` hors M/F → `null`, `dateNaissance` hors `YYYY-MM-DD` → `null`, `confidenceScore` borné à [0,1] (absent → 0), lignes sans nom **et** sans prénom retirées, 200 lignes max.
  - `visionAI.extractStudentList(input: { kind, mimeType?, buffer?, text? }) -> Promise<{ students: unknown[] }>` (appel Gemini avec `responseSchema`).
  - Callable `extractStudentList({ schoolId, storagePath, mimeType, fileName }) -> { students, placesRestantes: number }`.

- [ ] **Step 1: Write the failing tests** (`studentImport.test.js`) :
  - `.xlsx` construit en mémoire avec `XLSX.utils.book_new()` : deux feuilles « 6e A » et « Notes » ; le texte renvoyé contient `# Feuille : 6e A`, `# Feuille : Notes` et les valeurs `MBARGA,Awa` en CSV.
  - `.csv` : texte renvoyé identique au contenu (UTF-8, accents conservés : `Éloïse`).
  - fixture `liste-6eA.docx` (tableau 3 lignes, à créer une fois avec Word ou LibreOffice et committer) : le texte contient les trois noms.
  - `image/jpeg` et `application/pdf` → `{ kind: 'file', mimeType }`.
  - `fileName: 'liste.doc'` (mimeType `application/msword`) → rejet avec le message `.doc` exact.
  - `normalizeStudentRows` : `{ nom: ' mbarga ', prenom: 'awa  marie', sexe: 'f', confidenceScore: 1.4 }` → `{ nom: 'MBARGA', prenom: 'Awa Marie', sexe: 'F', dateNaissance: null, isRepeater: false, confidenceScore: 1 }` ; `sexe: 'X'` → `null` ; `dateNaissance: '12/03/2014'` → `null` ; ligne `{ nom: 'NGO' }` gardée avec `prenom: ''` ; ligne vide retirée ; 250 lignes → 200.
- [ ] **Step 2:** `npm install mammoth xlsx` dans `backend/functions`, puis `npm test` → FAIL (module absent).
- [ ] **Step 3:** implémenter `lib/studentImport.js` (types docx : `application/vnd.openxmlformats-officedocument.wordprocessingml.document` ou extension `.docx` ; Excel : `.xlsx/.xls/.csv` ou les types MIME correspondants ; décision par extension quand le MIME est générique `application/octet-stream`).
- [ ] **Step 4:** ajouter `extractStudentList` à `services/visionAI.js` en réutilisant le client et `MODEL_NAME` ; `config.responseSchema` = objet `{ students: array of { nom, prenom, sexe (nullable enum M/F), dateNaissance (nullable string), isRepeater (boolean), confidenceScore (number) } }`. Prompt (français) reprenant les consignes de la spec §5.2 point 3. Factoriser la garde « clé absente » existante plutôt que la recopier.
- [ ] **Step 5:** créer la callable sur le modèle de `extractRegistrationDocument.js` : mêmes gardes, chemin préfixé par `schools/${schoolId}/studentImports/`, `secrets: [GEMINI_API_KEY]`, `timeoutSeconds: 120` ; télécharge, convertit, appelle Gemini, normalise, supprime le fichier (`file.delete()`, erreur ignorée), calcule `placesRestantes = max(0, maxStudents - currentStudentCount)`. L'exporter depuis `modules/students/index.js`.
- [ ] **Step 6:** règle Storage `match /schools/{schoolId}/studentImports/{uploaderUid}/{fileName}` : lecture `isSuperadmin() || (isPedagogicalStaff(schoolId) && request.auth.uid == uploaderUid)` ; écriture `isPedagogicalStaff(schoolId) && request.auth.uid == uploaderUid && isValidImport()` avec `isValidImport()` = taille < 10 Mo et `contentType` image/*, PDF, docx, xlsx, xls (`application/vnd.ms-excel`), csv (`text/csv`) ou `application/octet-stream` ; suppression autorisée au même auteur.
- [ ] **Step 7:** `npm test` → PASS.
- [ ] **Step 8: Commit** `feat(eleves): lecture d'une liste d'élèves par Gemini`

### Task 3: Inscription d'un lot (`registerStudentsBatch`)

**Files:**
- Create: `backend/functions/src/lib/studentBatch.js` (validation et quota, purs)
- Create: `backend/functions/src/modules/students/registerStudentsBatch.js`
- Modify: `backend/functions/src/modules/students/index.js` (`registerStudent.js` reste inchangé : seul le lot utilise `'import_liste'`)
- Test: `backend/functions/test/studentBatch.test.js`

**Interfaces:**
- Consumes: `nextMatricules` (Task 1).
- Produces:
  - `validateBatchStudents(students) -> Array<{ nom, prenom, sexe, dateNaissance, isRepeater }>` — lève `invalid-argument` si ce n'est pas un tableau de 1 à 200 éléments ou si une ligne a `nom` ou `prenom` vide après trim (message « Ligne 3 : nom et prénom sont requis. », numérotation à partir de 1).
  - `checkBatchQuota({ currentStudentCount, maxStudents }, count)` — lève `failed-precondition` « Il reste X places, la liste en contient N. » si dépassé.
  - Callable `registerStudentsBatch({ schoolId, classId, students }) -> { count: number, matricules: string[] }`.

- [ ] **Step 1: Write the failing tests** : `validateBatchStudents([])` rejette ; 201 lignes rejetées ; ligne 2 sans prénom → message « Ligne 2 : nom et prénom sont requis. » ; champs inconnus retirés, `isRepeater` converti en booléen. `checkBatchQuota({ currentStudentCount: 40, maxStudents: 50 }, 12)` → « Il reste 10 places, la liste en contient 12. » ; `…, 10)` → pas d'erreur ; `currentStudentCount` absent traité comme 0.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** implémenter `lib/studentBatch.js`.
- [ ] **Step 4:** implémenter la callable : `requirePedagogicalStaff`, `classId` requis, validation, puis **une** transaction : lire école et classe, refuser si absente ou école non active (mêmes messages que `registerStudent`), `checkBatchQuota`, `nextMatricules(count)`, créer chaque élève avec les champs de `registerStudent` (`registrationMethod: 'import_liste'`, `parent: {}`, `balanceDue` = `tuitionAmount` de la classe, `createdBy`), incrémenter `currentStudentCount` de N. Après : `afterStudentWrite(schoolId, null, { classId, status: 'inscrit' })` une fois. Exporter.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6: Commit** `feat(eleves): inscription d'une liste en une seule transaction`

### Task 4: Badge « R » des redoublants

**Files:**
- Create: `packages/ui/src/components/RepeaterBadge.tsx` ; Modify: `packages/ui/src/index.ts`
- Modify: `admin-school/src/pages/admin-ecole/Students.tsx` (cartes l.~100 et tableau l.~139), `admin-school/src/pages/admin-ecole/ClassDetail.tsx`, `admin-school/src/pages/enseignant/Notes.tsx`, `admin-school/src/pages/surveillant/Appel.tsx`
- Modify: `backend/functions/src/modules/grades/generateEmptyGradeSheet.js` (`fullName` + ` (R)` si `isRepeater`)
- Test: `packages/ui/test/repeaterBadge.test.tsx`

**Interfaces:**
- Produces: `RepeaterBadge({ show }: { show?: boolean }) -> JSX.Element | null`.

- [ ] **Step 1: Write the failing test** avec `renderToStaticMarkup` (`react-dom/server`) : `show` vrai → contient `>R<`, `title="Redoublant(e)"`, `aria-label="Redoublant(e)"`, classes `bg-brand-100` et `text-brand-800` ; `show` faux ou absent → chaîne vide.
- [ ] **Step 2:** `npm test --workspace packages/ui` → FAIL.
- [ ] **Step 3:** implémenter (`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-bold leading-none`, marge gauche `ml-1.5`) et exporter.
- [ ] **Step 4:** placer `<RepeaterBadge show={s.isRepeater} />` juste après le nom dans les quatre pages ; vérifier que chaque requête de ces pages ramène déjà `isRepeater` (documents élèves complets) — sinon l'ajouter à la projection ou au type local.
- [ ] **Step 5:** `npm test --workspace packages/ui`, `npm run typecheck --workspace admin-school`, `cd backend/functions && npm test` → PASS.
- [ ] **Step 6: Commit** `feat(eleves): repère R des redoublants dans les listes`

### Task 5: Page « Importer une liste »

**Files:**
- Create: `admin-school/src/lib/studentImport.ts` (logique pure) ; Test: `admin-school/src/lib/studentImport.test.ts`
- Create: `admin-school/src/pages/admin-ecole/ImportStudents.tsx`
- Modify: `admin-school/src/lib/callables.ts`, `admin-school/src/lib/types.ts` (`registrationMethod` + `'import_liste'`), `admin-school/src/pages/admin-ecole/StudentDetail.tsx` (libellé « Import de liste »), `admin-school/src/App.tsx` (route `/eleves/importer`, `RequireRole role={DIRECTION}`, **avant** `/eleves/:studentId`), `admin-school/src/lib/espaces.tsx` (`{ pattern: "/eleves/importer", title: "Importer une liste", espace: "etablissement" }`), `Students.tsx` (bouton « Importer une liste » à côté de « Inscrire un élève »), `ClassDetail.tsx` (lien vers `/eleves/importer?classe=<classId>`)

**Interfaces:**
- Consumes: callables de Tasks 2 et 3.
- Produces (dans `lib/studentImport.ts`) :
  - `type ImportRow = { key: string; included: boolean; nom: string; prenom: string; sexe: "M" | "F" | null; dateNaissance: string | null; isRepeater: boolean; lowConfidence: boolean }`
  - `toImportRows(students: ExtractedStudent[]) -> ImportRow[]` (`included = !lowConfidence`, `lowConfidence = confidenceScore < 0.7 || !nom || !prenom`)
  - `summarizeImport(rows, placesRestantes) -> { found: number; selected: number; overQuota: boolean; canSubmit: boolean; message: string | null }` — `found === 0` → message « Aucun élève trouvé dans ce fichier. » ; `overQuota` → « Il reste X places, vous en avez coché N. Décochez des lignes ou demandez une hausse de quota. » ; `canSubmit` faux si 0 coché, si dépassement, ou si une ligne cochée a nom ou prénom vide.
  - `findDuplicates(rows, existing: { nom: string; prenom: string }[]) -> Set<string>` (clés des lignes ; comparaison sans accents, casse ni espaces superflus).
- `callables.ts` : `extractStudentList(input: { schoolId; storagePath; mimeType; fileName }) -> { students: ExtractedStudent[]; placesRestantes: number }`, `registerStudentsBatch(input: { schoolId; classId; students: Omit<ImportRow, "key" | "included" | "lowConfidence">[] }) -> { count: number; matricules: string[] }`.

- [ ] **Step 1: Write the failing tests** pour les trois fonctions : seuil 0.7 (0.69 décoché, 0.7 coché) ; ligne sans prénom décochée ; `summarizeImport` sur 0 ligne, sur 12 cochées avec 10 places, sur 10 avec 10 places (`canSubmit` vrai) ; `findDuplicates` repère « ÉTOUNDI Jean » contre `{ nom: "Etoundi", prenom: " jean " }`.
- [ ] **Step 2:** `npm test --workspace admin-school` → FAIL.
- [ ] **Step 3:** implémenter `lib/studentImport.ts` et les ajouts de `callables.ts` / `types.ts`.
- [ ] **Step 4:** construire la page (spec §4) : étape 1 sélecteur de classe (présélection via `?classe=`) + champ fichier `accept="image/*,.pdf,.docx,.xlsx,.xls,.csv"` ; refus côté client au-delà de 10 Mo et pour `.doc` (même message que le serveur) ; dépôt via `backend.uploadFile("schools/<schoolId>/studentImports/<uid>/<Date.now()>-<nom>", file)` ; étape 2 `Spinner` + « Lecture de la liste… » ; étape 3 tableau éditable (cartes sous `md`), lignes `lowConfidence` surlignées `bg-warning-50`, avertissement « Déjà inscrit ? », boutons « Ajouter une ligne » / supprimer, en-tête « N élèves trouvés · X places restantes sur votre palier » ; étape 4 bouton « Inscrire N élèves » (désactivé si `!canSubmit`), puis écran de succès « N élèves inscrits dans <classe> » avec lien vers la classe. Erreurs via `classifyCallableError` et `ErrorDisplay` existants ; en cas d'échec le tableau est conservé.
- [ ] **Step 5:** route, `routeMeta`, boutons d'accès, libellé « Import de liste ».
- [ ] **Step 6:** `npm test --workspace admin-school` et `npm run typecheck --workspace admin-school` → PASS.
- [ ] **Step 7: Commit** `feat(eleves): page d'import d'une liste d'élèves`

### Task 6: Vérification de bout en bout

- [ ] **Step 1:** `npm run build:admin-school` et `cd backend/functions && npm test` → succès.
- [ ] **Step 2:** lancer l'app locale (`preview_start admin-school`, émulateurs comme pour `seedDemo.js`) avec un compte de démo ; importer un `.xlsx` de 5 élèves dont un « R » : tableau correct, inscription, badge « R » visible dans la liste des élèves et le détail de la classe, effectif mis à jour. Si l'émulateur n'a pas de clé Gemini, vérifier le message « lecture automatique non activée » et tester le reste avec une réponse simulée.
- [ ] **Step 3:** vérifier qu'un lot dépassant le quota de démo est refusé sans aucune inscription.
- [ ] **Step 4:** rapport à l'utilisateur ; ne rien déployer sans son accord (voir état du déploiement : fonctions puis règles, puis Hosting).

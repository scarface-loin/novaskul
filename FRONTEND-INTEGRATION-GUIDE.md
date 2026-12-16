# Fiche d'intégration frontend — ERP Nova School

**Destinataire :** Développeur front-end
**Backend :** `backend/` (fonctions Node 22 servies par Render + Firestore + Supabase Storage) — voir `backend/README.md` pour l'implémentation
**Périmètre couvert par le backend :** exactement `cahier-des-charges-backend-erp-etablissement.md`
**Statut :** V1 — à valider avec le design/UX avant développement

Cette fiche décrit tout ce qu'il faut savoir côté client pour construire les interfaces sans
avoir à lire le code du backend. Deux applications distinctes sont prévues (dossiers déjà créés
à la racine du repo) :

- **`super-admin/`** — utilisée uniquement par l'éditeur de la solution (rôle `superadmin`) :
  gestion des établissements clients.
- **`admin-school/`** — utilisée par chaque établissement, avec deux rôles au sein d'une même
  app (`admin_ecole` et `enseignant`), l'UI s'adaptant au rôle courant.

---

> **Production : serveur Render, pas Cloud Functions.** Les applications passent par `backend`
> (`src/lib/api.ts`, créé par `createBackend` de `packages/ui`) : `backend.callable(nom)`,
> `backend.uploadFile(chemin, fichier)` et `backend.fileUrl(chemin)`. Avec `VITE_API_URL` au build,
> ces appels vont au serveur Render et à Supabase ; sans elle (développement local), aux Cloud
> Functions et à Storage. **Ne pas appeler `httpsCallable`, `uploadBytes` ou `getDownloadURL`
> directement dans une page** : cela ne marcherait pas en production. Dans la suite, « Cloud
> Function » désigne une fonction du backend, quel que soit son hébergement.

## Sommaire

1. Architecture générale et principe de sécurité
2. Authentification, rôles et bootstrap
3. Configuration du SDK Firebase côté client
4. Modèle de données Firestore (lecture directe)
5. Référence complète des Cloud Functions
6. Téléversement direct vers Storage (chemins autorisés)
7. Flux UX détaillés
8. `bulletinTemplateConfig` — référence complète
9. Génération et téléchargement des PDF
10. Gestion des erreurs
11. Points d'attention / pièges connus

---

## 1. Architecture générale et principe de sécurité

- **Aucune écriture directe dans Firestore n'est autorisée au client.** Toutes les mutations
  (créer, modifier, supprimer quoi que ce soit) passent par un **appel de Cloud Function**
  (`httpsCallable`). Le frontend ne fait jamais de `setDoc`/`updateDoc`/`deleteDoc` Firestore
  directement — seulement des lectures (`getDoc`, `getDocs`, `onSnapshot`, requêtes).
- Les **lectures Firestore directes** sont en revanche encouragées pour les listes/tableaux de
  bord (moins de latence, temps réel possible avec `onSnapshot`) : les règles de sécurité
  filtrent automatiquement par rôle et par établissement à partir du token de l'utilisateur
  connecté — le frontend n'a rien à faire de spécial pour ce cloisonnement, il suffit d'être
  connecté avec le bon compte.
- Le **Storage** suit le même principe, sauf pour 3 chemins précis où le client est autorisé à
  déposer un fichier directement (voir section 6) — nécessaire pour l'upload d'images avant leur
  traitement par l'IA.
- Toute génération de PDF se fait côté serveur ; le frontend ne fait jamais de mise en page PDF,
  seulement l'affichage/téléchargement du résultat (voir section 9).

---

## 2. Authentification, rôles et bootstrap

### 2.1 Connexion

Simple email/mot de passe via Firebase Authentication (`signInWithEmailAndPassword`). **Il n'y a
aucun écran d'inscription** dans aucune des deux apps : tous les comptes (`superadmin`,
`admin_ecole`, `censeur`, `surveillant_general`, `enseignant`) sont créés exclusivement par un
rôle supérieur via une Cloud Function (jamais d'auto-inscription, cf. section 11 du cahier des
charges).

**`censeur` et `surveillant_general`** (nouveau 2026-09-05, hors cahier des charges initial) sont
des rôles additifs à `admin_ecole` (le proviseur), créés via `createStaffAccount` — voir le
module Personnel d'encadrement en section 5. `admin_ecole` reste le nom technique du rôle
proviseur (non renommé, décision volontaire pour limiter le risque de régression). `censeur` a
les mêmes droits que `admin_ecole` **sauf la finance** (paiements/comptabilité/salaires restent
`admin_ecole` seul) ; `surveillant_general` gère le contrôle quotidien des présences/absences
(module Présences, section 5) et n'a pas les droits pédagogiques du censeur.

### 2.2 Lire le rôle et l'établissement de l'utilisateur connecté

Le rôle et le `schoolId` sont portés par des **Custom Claims** sur le token, jamais par un champ
Firestore à faire confiance côté client :

```js
import { getAuth, onAuthStateChanged } from "firebase/auth";

onAuthStateChanged(getAuth(), async (user) => {
  if (!user) return; // déconnecté
  const { claims } = await user.getIdTokenResult();
  // claims.role  -> "superadmin" | "admin_ecole" | "censeur" | "surveillant_general" | "enseignant"
  // claims.schoolId -> string, absent pour un superadmin
});
```

Ces claims sont fixées une seule fois à la création du compte et ne changent jamais après
(aucune Cloud Function ne modifie le rôle ou le `schoolId` d'un compte existant) — pas besoin de
gérer un scénario de "claims qui changent en cours de session".

### 2.3 Établissement suspendu

Si le superadmin suspend un établissement (`toggleSchoolStatus`), les comptes Firebase Auth de
l'admin école, de tous ses enseignants ET de son personnel d'encadrement (censeur/surveillant
général) sont **désactivés** immédiatement (`disabled: true`). La tentative de connexion échoue alors avec le code
`auth/user-disabled` — à intercepter spécifiquement pour afficher un message du type
*"Cet établissement a été suspendu, contactez votre fournisseur."* plutôt qu'une erreur
générique de mot de passe incorrect.

Autre subtilité : un token déjà émis avant la suspension reste valide jusqu'à son expiration
naturelle (environ 1h). Le backend revérifie donc systématiquement le statut de l'établissement
à **chaque** appel de Cloud Function (pas seulement à la connexion) et renvoie
`failed-precondition` / *"Cet établissement est suspendu."* si besoin — le frontend doit donc
aussi gérer cette erreur sur n'importe quel appel, pas seulement au login.

### 2.4 Bootstrap du tout premier superadmin

Il n'existe **aucune Cloud Function pour créer un superadmin** (problème de l'œuf et de la
poule : aucun rôle n'est habilité à créer un superadmin). Le tout premier compte superadmin est
créé une seule fois par environnement (dev/prod), avant même que l'app `super-admin/` ait une
utilité, via `backend/scripts/bootstrapSuperadmin.js` (script Admin SDK one-shot, hors périmètre
frontend - voir les instructions en tête de ce fichier pour la clé de compte de service requise) :

```bash
cd backend/scripts
npm install
node bootstrapSuperadmin.js --email=admin@nova-aura.app --password=UnMotDePasseSolide123!
```

---

## 3. Configuration du SDK Firebase côté client

### 3.1 Config du projet

Le projet Firebase est **`nova-aura`**. Config à utiliser dans les deux apps (`admin-school/` et
`super-admin/`) :

```js
const firebaseConfig = {
  apiKey: "AIzaSyBlBnqnFyIVnBUfyIToqwu6u-DECNijYJg",
  authDomain: "nova-aura.firebaseapp.com",
  projectId: "nova-aura",
  storageBucket: "nova-aura.firebasestorage.app",
  messagingSenderId: "684057310840",
  appId: "1:684057310840:web:3f726d25a4bb7e0a9b5f8d",
  measurementId: "G-05X7TBH7LM",
};
```

C'est la config par défaut générée par la console Firebase (Paramètres du projet → Vos
applications → Web) — elle n'a rien de secret (elle est de toute façon visible dans le bundle
JS livré au navigateur), mais elle **n'inclut ni Firestore, ni Auth, ni Functions, ni Storage**
par défaut : voir 3.2/3.4 pour l'initialisation complète à utiliser à la place du simple
`getAnalytics(app)` proposé par la console.

### 3.2 Région des Cloud Functions — point d'attention critique

Toutes les Cloud Functions sont déployées sur la région **`europe-west1`**, pas la région par
défaut du SDK (`us-central1`). Il faut **explicitement** passer la région à `getFunctions`,
sinon tous les appels échoueront (fonction introuvable). Fichier `firebase.js` complet à utiliser
dans les deux apps, à la place du snippet minimal (juste `initializeApp` + `getAnalytics`)
généré par la console Firebase :

```js
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import { getStorage } from "firebase/storage";
import { isSupported, getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyBlBnqnFyIVnBUfyIToqwu6u-DECNijYJg",
  authDomain: "nova-aura.firebaseapp.com",
  projectId: "nova-aura",
  storageBucket: "nova-aura.firebasestorage.app",
  messagingSenderId: "684057310840",
  appId: "1:684057310840:web:3f726d25a4bb7e0a9b5f8d",
  measurementId: "G-05X7TBH7LM",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, "europe-west1"); // <- ne pas oublier le 2e argument
export const storage = getStorage(app);

// getAnalytics() jette une exception si le navigateur ne supporte pas measurement (Safari privé,
// bloqueurs de pub...) ou en environnement de test/émulateur - toujours passer par isSupported().
export const analyticsPromise = isSupported().then((ok) => (ok ? getAnalytics(app) : null));
```

### 3.3 Émulateurs (développement local)

Le backend expose une config d'émulateurs prête à l'emploi (`backend/firebase.json`) :

| Service | Port |
|---|---|
| Auth | 9099 |
| Functions | 5001 |
| Firestore | 8080 |
| Storage | 9199 |
| Emulator UI | par défaut (voir `firebase emulators:start`) |

À ajouter dans le même `firebase.js`, juste après les `export const` ci-dessus (`import.meta.env.DEV`
est spécifique à Vite ; adapter selon l'outillage réellement choisi, ex. `process.env.NODE_ENV !== "production"`) :

```js
import { connectAuthEmulator } from "firebase/auth";
import { connectFunctionsEmulator } from "firebase/functions";
import { connectFirestoreEmulator } from "firebase/firestore";
import { connectStorageEmulator } from "firebase/storage";

if (import.meta.env.DEV) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
```

Lancer le backend en local : `cd backend && firebase emulators:start --only functions,firestore,auth,storage`
(nécessite `cd backend/functions && npm install` au préalable).

### 3.4 Appeler une Cloud Function

```js
const callable = backend.callable("recordPayment");
// Attente maximale de 70 s par défaut ; pour un traitement long :
// backend.callable("confirmAndStoreBulletins", { timeout: 310_000 })
try {
  const { data } = await callable({ schoolId, studentId, amount, paymentMethod: "mtn_momo" });
  // data = { paymentId, receiptNumber, totalPaid, balanceDue, receipt: { fileName, pdfBase64 } }
} catch (err) {
  // err.code (ex. "functions/failed-precondition"), err.message (déjà en français, affichable tel quel)
}
```

---

## 4. Modèle de données Firestore (lecture directe)

Toutes les collections sont sous `/schools/{schoolId}/...`, sauf `/schools/{schoolId}` lui-même.
Un `superadmin` peut lire tous les `schoolId` ; `admin_ecole`/`enseignant` ne voient que le leur
(imposé par les règles, pas besoin de filtrer côté client). Un `enseignant` ne voit, sur
`students` et `grades`, que les documents dont `classId` fait partie de ses classes assignées
(champ `assignedClassIds` de son propre compte enseignant).

**Aucune de ces collections n'est accessible en écriture directe** — lecture seule, toute
modification passe par les Cloud Functions de la section 5.

### `/schools/{schoolId}`
| Champ | Type | Notes |
|---|---|---|
| name, type (`primaire`\|`secondaire`\|`superieur`), address, phone | string | |
| code | string | code court utilisé dans les matricules (ex. `LBD`) |
| ministryHeader | map | `{ ministere_fr, ministere_en, sigle, delegationRegionale_fr, delegationRegionale_en, delegationDepartementale_fr, delegationDepartementale_en }` — les 4 derniers champs sont vides par défaut et **doivent être saisis par le superadmin à la création de l'école** (dépendent de la localisation géographique de l'établissement) sous peine d'un en-tête de bulletin/reçu incomplet |
| logoUrl | string \| null | URL signée longue durée, pour prévisualisation uniquement (le PDF n'utilise pas ce champ, voir section 6) |
| logoStoragePath | string \| null | chemin Storage faisant foi pour le rendu PDF |
| maxStudents, currentStudentCount | number | quota, maintenu automatiquement |
| adminEmail | string | |
| status | `active` \| `suspendu` | |
| academicYear | string | ex. `2026-2027` |
| bulletinTemplateConfig | map | voir section 8 |
| createdAt | Timestamp | lecture directe Firestore → objet `Timestamp` natif (`.toDate()`) |

### `/schools/{schoolId}/classes/{classId}`
`name`, `level`, `effectif` (number, calculé), `classTeacherUid`, `tuitionAmount` (number),
`tuitionInstallments` (array de `{ label, amount?, percentage?, dueDate }`).

### `/schools/{schoolId}/classes/{classId}/subjects/{subjectId}`
`name`, `coefficient` (number), `category` (string — **c'est ce champ qui pilote le
regroupement par domaine dans les bulletins primaire**, pas le sous-champ `matieres` d'un
domaine dans `bulletinTemplateConfig`), `teacherUid`, `order` (number, ordre d'affichage).

### `/schools/{schoolId}/students/{studentId}`
`matricule`, `nom`, `prenom`, `dateNaissance`, `lieuNaissance`, `sexe`, `classId`,
`isRepeater` (bool), `parent` (`{nom, telephone, email}`), `registrationMethod`
(`capture_document`\|`saisie_manuelle`), `status` (`inscrit`\|`desinscrit`), `totalPaid`,
`balanceDue` (number), `createdAt`.

- `/documents/{documentId}` : `type`, `storagePath`, `ocrExtractedData`, `verifiedByAdmin`.
- `/payments/{paymentId}` : `amount`, `installmentLabel`, `paymentMethod`, `receiptNumber`,
  `recordedBy`, `paidAt`.

### `/schools/{schoolId}/teachers/{teacherId}`
**L'ID du document est l'UID Firebase Auth de l'enseignant** (pas un ID auto-généré). `nom`,
`prenom`, `telephone`, `email`, `authUid`, `assignments` (array `{classId, subjectId}`),
`assignedClassIds` (array de `classId`, dénormalisé, ne pas utiliser pour l'affichage — utile
uniquement aux règles de sécurité), `status` (`actif`\|`inactif`).

### `/schools/{schoolId}/staff/{staffId}`
`nom`, `prenom`, `fonction`, `linkedTeacherId` (string\|null), `salaryAmount`,
`paymentSchedule`. Registre de paie, **sans lien Auth** (à ne pas confondre avec
`staffAccounts` ci-dessous).

### `/schools/{schoolId}/staffAccounts/{uid}` (nouveau 2026-09-05)
**L'ID du document est l'UID Firebase Auth**, comme `/teachers/{teacherId}`. `nom`, `prenom`,
`telephone`, `email`, `authUid`, `role` (`censeur`\|`surveillant_general`), `status`
(`actif`\|`inactif`). Créé par `createStaffAccount` (section 5) — distinct de `/staff`
(registre de paie sans lien Auth) et de `/teachers` (champs propres aux affectations
classe/matière).

### `/schools/{schoolId}/salaryPayments/{id}` et `/accountingEntries/{id}`
Respectivement `{staffId, month, amount, paidAt, status}` et
`{type: "recette"|"depense", category, amount, description, date, relatedPaymentId}`.

### `/schools/{schoolId}/academicPeriods/{periodId}`
`label`, `type` (`trimestre`\|`semestre`), `order`, `startDate`, `endDate` (chaînes libres
fournies par l'admin école, pas des Timestamp).

### `/schools/{schoolId}/grades/{gradeId}`
ID = `{studentId}_{subjectId}_{periodId}_{sequenceKey}`. `studentId`, `classId`, `subjectId`,
`periodId`, `value` (number\|null), `sequenceKey`, `enteredVia` (`manuel`\|`scan_ia`),
`sourceImageStoragePath`, `confidenceScore`, `status` (`brouillon`\|`validee`), `enteredBy`,
`enteredAt`.

### `/schools/{schoolId}/bulletins/{bulletinId}`
ID = `{studentId}_{periodId}`. `studentId`, `classId`, `periodId`, `computedResults` (voir
sortie de `computeClassResults`, section 5), `classProfileSnapshot`
(`{moyenneClasse, moyenneMax, moyenneMin, tauxReussite, effectif}`), `status`
(`brouillon`\|`confirme`), `pdfStoragePath` (renseigné seulement après confirmation),
`generatedAt`, `confirmedAt`, `staleAfterCorrection` (bool, absent normalement — présent et
`true` si une note a été corrigée après ce calcul, voir module Correction de notes en section 5 ;
signale qu'il faut relancer `computeClassResults` avant de faire à nouveau confiance à ce
bulletin).

### `/schools/{schoolId}/gradeCorrectionRequests/{requestId}` (nouveau 2026-09-04)
Voir le module Correction de notes en section 5 pour le détail des champs.

### `/schools/{schoolId}/classBulletins/{classId}_{periodId}`
`classId`, `periodId`, `pdfStoragePath`, `studentCount`, `generatedAt`.

### `/schools/{schoolId}/attendance/{classId}_{date}` (nouveau 2026-09-05)
ID = `{classId}_{date}` (`date` au format `YYYY-MM-DD`, un seul appel par classe par jour — une
resaisie du même jour remplace l'appel précédent). `classId`, `date`, `entries` (array de
`{studentId, status: "present"|"absent"}`), `enteredVia` (`manuel`\|`scan`),
`sourceImageStoragePath`, `enteredBy`, `enteredAt`. Lecture ouverte à `surveillant_general`,
`censeur`, `admin_ecole`, et à l'`enseignant` pour ses classes assignées (lecture seule — seul le
premier groupe peut écrire, via `submitAttendance`).

### `/schools/{schoolId}/smsLog/{id}` (nouveau 2026-09-05)
Journal des alertes SMS déclenchées par `onAttendanceWritten` (seuil d'absences franchi) :
`to`, `message`, `studentId`, `reason`, `status` (`pending_provider` tant qu'aucun fournisseur
SMS/WhatsApp n'est branché côté backend — voir CHANGELOG-BACKEND.md), `createdAt`.

---

## 5. Référence complète des Cloud Functions

Toutes sont des `httpsCallable` (région `europe-west1`), sauf `verifyBulletin` (voir note en
fin de section). L'argument `schoolId` est systématiquement requis (sauf pour le module
superadmin, où il désigne l'établissement ciblé) — il n'est **jamais** déduit implicitement du
compte connecté par le backend, donc le frontend doit toujours le fournir explicitement (le
récupérer via les claims pour `admin_ecole`/`enseignant`).

### Module Superadmin (rôle `superadmin`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `createSchool` | `{name, type, code, address?, phone?, maxStudents, academicYear, adminEmail, adminPassword?, ministryHeader?}` | `{schoolId, adminEmail, temporaryPassword?}` (`temporaryPassword` présent seulement si `adminPassword` non fourni — à afficher une seule fois à l'écran, jamais stocké) |
| `updateSchoolQuota` | `{schoolId, maxStudents}` | `{schoolId, maxStudents}` |
| `setSchoolAdminPassword` | `{schoolId, newPassword}` (min. 8 caractères) | `{schoolId, success: true}` |
| `toggleSchoolStatus` | `{schoolId, status: "active"\|"suspendu"}` | `{schoolId, status}` |
| `listSchools` | `{}` | `{schools: [{schoolId, name, type, status, adminEmail, academicYear, maxStudents, currentStudentCount, quotaUsagePercent, createdAt}], totals: {schoolCount, activeCount, suspendedCount, totalStudents}}` — `createdAt` déjà en ISO 8601 |
| `setSchoolLogo` | `{schoolId, storagePath}` (fichier déjà déposé, voir section 6) | `{schoolId, logoStoragePath, logoUrl}` |

### Module Configuration académique (rôle `admin_ecole`)

**`configureClassSubjects`** — dispatché par `action` :

| `action` | Entrée additionnelle | Sortie |
|---|---|---|
| `listClasses` | — | `{classes: [{classId, name, level, effectif, classTeacherUid, tuitionAmount, tuitionInstallments, subjects: [{subjectId, name, coefficient, category, teacherUid, order}]}]}` |
| `createClass` | `data: {name, level?, classTeacherUid?, tuitionAmount?, tuitionInstallments?}` | `{classId}` |
| `updateClass` | `classId, data: {...champs à modifier}` | `{classId}` |
| `deleteClass` | `classId` | `{classId, deleted: true}` — refusé (`invalid-argument`) si des élèves inscrits y sont rattachés |
| `createSubject` | `classId, data: {name, coefficient?, category?, teacherUid?, order?}` | `{classId, subjectId}` |
| `updateSubject` | `classId, subjectId, data` | `{classId, subjectId}` |
| `deleteSubject` | `classId, subjectId` | `{classId, subjectId, deleted: true}` |

**`configureAcademicPeriods`** — dispatché par `action` :

| `action` | Entrée additionnelle | Sortie |
|---|---|---|
| `list` | — | `{periods: [{periodId, label, type, order, startDate, endDate}]}` |
| `create` | `data: {label, type: "trimestre"\|"semestre", order?, startDate?, endDate?}` | `{periodId}` |
| `update` | `periodId, data` | `{periodId}` |
| `delete` | `periodId` | `{periodId, deleted: true}` |
| `updateBulletinTemplateConfig` | `bulletinTemplateConfig` (objet complet, voir section 8) | `{schoolId, updated: true}` |

### Module Enseignants (rôle `admin_ecole`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `createTeacherAccount` | `{schoolId, nom, prenom, telephone?, email, password?, assignments: [{classId, subjectId}]}` | `{teacherId, email, temporaryPassword?}` |
| `resetTeacherPassword` | `{schoolId, teacherId, newPassword}` | `{teacherId, success: true}` |
| `updateTeacherAssignments` | `{schoolId, teacherId, assignments: [{classId, subjectId}]}` (liste complète, pas un diff) | `{teacherId, assignments}` |

### Module Personnel d'encadrement (nouveau 2026-09-05 — rôle `admin_ecole` uniquement)

Réservé au proviseur (pas `requirePedagogicalStaff` : dans la hiérarchie réelle, c'est lui qui
nomme censeur et surveillant général, jamais l'inverse).

| Fonction | Entrée | Sortie |
|---|---|---|
| `createStaffAccount` | `{schoolId, role: "censeur"\|"surveillant_general", nom, prenom, telephone?, email, password?}` | `{staffId, role, email, temporaryPassword?}` |

### Module Inscription des élèves (rôle `admin_ecole`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `extractRegistrationDocument` | `{schoolId, storagePath, mimeType?}` (image déjà déposée, voir section 6) | `{extracted: {nom, prenom, dateNaissance, lieuNaissance, sexe, nomPere, nomMere, confidenceScore}, storagePath}` — à afficher sur un écran de vérification/correction, **rien n'est encore persisté** |
| `registerStudent` | `{schoolId, classId, nom, prenom, dateNaissance?, lieuNaissance?, sexe?, isRepeater?, parent?: {nom, telephone, email}, registrationMethod: "capture_document"\|"saisie_manuelle", documents?: [{type, storagePath, ocrExtractedData?, verifiedByAdmin?}], pendingStudentId?}` — voir flux détaillé section 7.1 pour `pendingStudentId`/`documents` | `{studentId, matricule}` |
| `generateRegistrationReceipt` | `{schoolId, studentId}` | `{fileName, pdfBase64}` (éphémère, voir section 9) |
| `updateStudentStatus` | `{schoolId, studentId, status: "inscrit"\|"desinscrit"}` | `{studentId, status}` |

### Module Pension et paiements (rôle `admin_ecole`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `setClassTuition` | `{schoolId, classId, tuitionAmount, tuitionInstallments: [{label, amount? \| percentage?, dueDate?}]}` | `{classId, tuitionAmount}` |
| `recordPayment` | `{schoolId, studentId, amount, installmentLabel?, paymentMethod: "especes"\|"mtn_momo"\|"orange_money"\|"virement"}` | `{paymentId, receiptNumber, totalPaid, balanceDue, receipt: {fileName, pdfBase64}}` |
| `getStudentStatement` | `{schoolId, studentId}` | `{student, tuitionAmount, totalPaid, balanceDue, payments: [{paymentId, amount, installmentLabel, paymentMethod, receiptNumber, recordedBy, paidAt}]}` — `paidAt` déjà en ISO 8601 |
| `listOverdueStudents` | `{schoolId}` | `{overdue: [{studentId, matricule, nom, prenom, classId, className, balanceDue, lastOverdueInstallment, dueDate}], count}` |

### Module Comptabilité et salaires (rôle `admin_ecole`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `setStaffSalary` | `{schoolId, staffId?, nom, prenom, fonction, linkedTeacherId?, salaryAmount, paymentSchedule?}` (omettre `staffId` = création) | `{staffId}` |
| `recordSalaryPayment` | `{schoolId, staffId, month, amount}` | `{salaryPaymentId}` |
| `addAccountingEntry` | `{schoolId, type: "recette"\|"depense", category, amount, description?, date?}` | `{entryId}` |
| `generateFinancialReport` | `{schoolId, startDate, endDate}` (chaînes de date, ex. `2026-01-01`) | `{period, totalRecettes, totalDepenses, solde, byCategory: {[categorie]: {recettes, depenses}}, entryCount}` |

### Module Enseignants — portail de notes (rôle `enseignant`, `admin_ecole` en override)

| Fonction | Entrée | Sortie |
|---|---|---|
| `generateEmptyGradeSheet` | `{schoolId, classId, subjectId, periodId, sequenceKey}` (⚠️ `sequenceKey` requis depuis le 2026-09-02, voir CHANGELOG-BACKEND.md) | `{fileName, pdfBase64}` (fiche vierge à imprimer, une seule séquence par fiche, QR imprimé en haut à droite) |
| `processScannedGradeSheet` | `{schoolId, storagePath, mimeType?, classId?, subjectId?, periodId?, sequenceKey?}` (scan déjà déposé, voir section 6 ; `classId`/`subjectId` deviennent optionnels depuis le 2026-09-02 si le QR de la fiche est lisible, voir CHANGELOG-BACKEND.md) | `{validated: [...], lowConfidence: [...], studentsWithoutGrade: [{studentId, fullName}], unresolvedRows: [{rawName, value}], sourceImageStoragePath, sheetInfo: {classId, subjectId, periodId, sequenceKey, detectedFromQr}}` — écran de validation en 3 zones, voir flux 7.3. Erreur `failed-precondition` si le QR détecté ne correspond pas à la classe/matière passée en paramètre (photo de la mauvaise fiche) |
| `submitValidatedGrades` | `{schoolId, classId, subjectId, periodId, sequenceKey, grades: [{studentId, value, confidence?}], sourceImageStoragePath?, enteredVia?}` | `{count}` |

Un `enseignant` ne peut agir que sur les couples `classId`/`subjectId` qui lui sont assignés
(vérifié côté serveur) — sinon `permission-denied`.

### Module Correction de notes (nouveau 2026-09-04 — hors cahier des charges initial)

L'élève n'ayant pas de compte dans ce système (portail élève reporté en V2), une erreur sur une
note déjà validée est signalée par l'enseignant ou l'admin école **en son nom** (pas de
formulaire élève). La correction n'est jamais appliquée immédiatement : elle passe par une
demande, validée ou rejetée par un admin école (même si soumise par un enseignant — contrôle à
quatre yeux minimal).

| Fonction | Rôle | Entrée | Sortie |
|---|---|---|---|
| `requestGradeCorrection` | `enseignant` (sur ses classes/matières assignées) ou `admin_ecole` | `{schoolId, studentId, subjectId, periodId, sequenceKey, requestedValue, reason}` (`requestedValue`: 0-20 ou `null` pour "en réalité absent(e)" ; `reason` texte libre non vide) | `{requestId}` |
| `reviewGradeCorrection` | `admin_ecole` uniquement | `{schoolId, requestId, decision: "approuvee"\|"rejetee", reviewNote?}` | `{requestId, status}`. Erreur `failed-precondition` si la demande a déjà été traitée (pas de double-validation) |
| `listGradeCorrectionRequests` | `enseignant` (ses propres demandes uniquement, filtré côté serveur) ou `admin_ecole` (toutes) | `{schoolId, status?: "en_attente"\|"approuvee"\|"rejetee"}` | `{requests: [{requestId, gradeId, studentId, classId, subjectId, periodId, sequenceKey, currentValue, requestedValue, reason, requestedBy, status, reviewedBy, reviewNote, createdAt, reviewedAt}]}` — dates déjà en ISO 8601 |

**Effet d'une approbation** : la note (`/schools/{schoolId}/grades/{gradeId}`) est mise à jour
immédiatement (`value`, plus `correctedFrom`/`correctedAt`/`correctedBy`/`correctionRequestId`
pour l'audit). **Si un bulletin avait déjà été calculé pour cette période**
(`/bulletins/{studentId}_{periodId}`), il est marqué `staleAfterCorrection: true` plutôt que
laissé silencieusement avec des résultats désormais faux — à afficher comme un avertissement
("résultats à recalculer") et à traiter en relançant `computeClassResults` pour la classe
concernée (aucun recalcul automatique).

Nouvelle collection Firestore `/schools/{schoolId}/gradeCorrectionRequests/{requestId}`, lecture
directe possible (mêmes règles que ci-dessus : admin école voit tout, enseignant seulement ses
propres demandes) — utile pour une file d'attente en temps réel côté admin sans repasser par
`listGradeCorrectionRequests` à chaque rafraîchissement.

### Module Présences (nouveau 2026-09-05 — rôle `surveillant_general`, `censeur`/`admin_ecole` en override)

Contrôle quotidien des présences/absences, saisi par le surveillant général (pas l'enseignant,
qui n'a pas ce rôle). Deux méthodes de saisie convergent vers le même écran de validation avant
`submitAttendance` : saisie manuelle directe, ou photo d'une fiche d'appel papier — **sans QR**
cette fois, contrairement à `processScannedGradeSheet` : `classId`/`date` sont choisis
explicitement dans l'app avant la photo (un surveillant général n'a pas d'assignations
classe/matière comme un enseignant, donc pas de risque de confusion à vérifier via QR).

| Fonction | Entrée | Sortie |
|---|---|---|
| `scanAttendanceSheet` | `{schoolId, classId, date, storagePath, mimeType?}` (scan déjà déposé sur `attendanceScans/{uploaderUid}/...`, voir section 6) | `{validated: [{studentId, fullName, value: "present"\|"absent", confidence}], lowConfidence: [...], studentsWithoutMark: [{studentId, fullName}], unresolvedRows: [{rawName, value}], sourceImageStoragePath, classId, date}` |
| `submitAttendance` | `{schoolId, classId, date, entries: [{studentId, status: "present"\|"absent"}], enteredVia?, sourceImageStoragePath?}` | `{attendanceId, count}` — un `set()` sur `classId_date` remplace l'appel précédent du même jour |
| `configureAttendanceSettings` | `{schoolId, alertThreshold}` (entier positif ; `censeur`/`admin_ecole` uniquement, pas le surveillant général — décision de politique d'établissement) | `{schoolId, alertThreshold}` |

**Alerte automatique** : `student.absenceCount` (maintenu par le trigger `onAttendanceWritten`)
franchissant `attendanceConfig.alertThreshold` (défaut 4) déclenche une entrée dans
`/schools/{schoolId}/smsLog` — voir section 4. **Aucun SMS n'est réellement envoyé pour
l'instant** (fournisseur non choisi, cf. CHANGELOG-BACKEND.md) : à traiter côté UI comme un
journal, pas comme une confirmation d'envoi.

### Module Bulletins (rôle `admin_ecole`)

| Fonction | Entrée | Sortie |
|---|---|---|
| `computeClassResults` | `{schoolId, classId, periodId}` | `{classId, periodId, studentCount, classProfileSnapshot, results: [{studentId, fullName, moyenneGenerale, rang}]}` — calcule et écrit les bulletins en `brouillon`, **prérequis avant `generateBulletinPDF`/`confirmAndStoreBulletins`** |
| `generateBulletinPDF` | `{schoolId, studentId, periodId, discipline?, travail?, decision?}` | `{fileName, pdfBase64}` — aperçu individuel, non stocké |
| `confirmAndStoreBulletins` | `{schoolId, classId, periodId, disciplineByStudentId?, travailByStudentId?, decisionByStudentId?}` | `{classId, periodId, studentCount, classBulletinStoragePath}` — stocke définitivement chaque PDF + le PDF de classe fusionné |

`discipline`/`travail` sont des objets `{ [clé de bulletinTemplateConfig.champsDiscipline ou .mentionsTravail]: valeur }` — voir section 8 pour la convention de valeurs. `decision` est une chaîne parmi `bulletinTemplateConfig.decisionsConseilClasse`.

**`verifyBulletin`** n'est **pas** un `httpsCallable` mais une URL HTTPS publique (sans
authentification), encodée dans le QR code imprimé sur chaque bulletin
(`https://novaskul-api.onrender.com/http/verifyBulletin?t=...` en production). Elle n'a pas
vocation à être appelée depuis l'app frontend — elle sert uniquement à qui scanne le QR sur un
bulletin papier ou PDF. Rien à implémenter ici, sauf éventuellement un lien de test.

---

## 6. Téléversement direct vers Storage (chemins autorisés)

Le client peut déposer un fichier (`backend.uploadFile`) **uniquement** sur
ces chemins ; toute autre tentative d'écriture Storage est refusée par les règles :

| Chemin | Qui peut écrire | Contrainte |
|---|---|---|
| `schools/{schoolId}/students/{studentId}/documents/{fileName}` | `admin_ecole`/`censeur` de cette école | image, < 10 Mo |
| `schools/{schoolId}/gradeSheetScans/{teacherUid}/{fileName}` | `enseignant`, uniquement dans **son propre** `{teacherUid}` (= son UID Auth) | image, < 10 Mo |
| `schools/{schoolId}/attendanceScans/{uploaderUid}/{fileName}` (nouveau 2026-09-05) | `surveillant_general`/`censeur`/`admin_ecole`, uniquement dans **son propre** `{uploaderUid}` (= son UID Auth) | image, < 10 Mo |
| `schools/{schoolId}/logo/{fileName}` | `superadmin` | — |

Tous les PDF générés (reçus, bulletins, fiches de notes) sont écrits exclusivement par les Cloud
Functions — jamais par le client.

---

## 7. Flux UX détaillés

### 7.1 Inscription d'un élève (deux parcours)

Point délicat : le chemin Storage des pièces jointes contient `{studentId}`, qui n'existe pas
encore tant que `registerStudent` n'a pas été appelé. Le client doit donc **générer l'ID à
l'avance** :

```js
import { doc, collection } from "firebase/firestore";
const pendingStudentId = doc(collection(db, "schools", schoolId, "students")).id; // pas d'écriture
```

**Parcours "capture de documents" :**
1. Photographier l'acte de naissance.
2. Upload vers `schools/{schoolId}/students/{pendingStudentId}/documents/{fileName}`.
3. Appeler `extractRegistrationDocument({schoolId, storagePath, mimeType})` → afficher les
   champs extraits sur un écran de vérification/correction manuelle.
4. Une fois confirmé par l'agent, appeler `registerStudent({..., pendingStudentId, documents: [{type: "acte_naissance", storagePath, ocrExtractedData, verifiedByAdmin: true}]})`.

**Parcours "saisie manuelle" :** directement `registerStudent({..., registrationMethod: "saisie_manuelle"})` (pas besoin de `pendingStudentId` ni de documents, sauf si une pièce est quand même jointe).

5. Dans les deux cas, `registerStudent` peut échouer avec `failed-precondition` si le quota de
   l'établissement est atteint — message déjà en français, à afficher tel quel avec un lien vers
   "contacter le superadmin".
6. Après succès, proposer immédiatement `generateRegistrationReceipt` (téléchargement PDF, voir
   section 9).

### 7.2 Enregistrement d'un paiement

`recordPayment` renvoie directement le reçu PDF en base64 dans la même réponse — pas besoin d'un
second appel. Afficher le nouveau `balanceDue` retourné pour mettre à jour l'UI sans recharger.

### 7.3 Saisie des notes assistée par IA (portail enseignant)

1. L'enseignant choisit classe/matière/période **et séquence** (une fiche = une séquence, parmi
   `bulletinTemplateConfig.sequencesParPeriode` de l'école) → `generateEmptyGradeSheet` →
   impression. La fiche imprime un QR identifiant école/classe/matière/période/séquence.
2. Il remplit la fiche à la main, la photographie, upload vers
   `schools/{schoolId}/gradeSheetScans/{monUid}/{fileName}`.
3. `processScannedGradeSheet({schoolId, storagePath})` — le backend décode le QR visible sur la
   photo pour retrouver automatiquement classe/matière/période/séquence (`sheetInfo` dans la
   réponse, avec `detectedFromQr: true`) : passer `classId`/`subjectId` en plus reste possible et
   sert alors de vérification croisée (erreur `failed-precondition` explicite si la photo envoyée
   ne correspond pas à la classe/matière attendue - mauvaise fiche photographiée par erreur). Si
   le QR n'est pas lisible (mauvais cadrage, ancienne fiche générée avant le 2026-09-02),
   `classId`/`subjectId` redeviennent requis en paramètres et `periodId`/`sequenceKey` doivent
   être suivis côté frontend (choisis à l'étape 1) plutôt que déduits de la réponse. → écran de
   validation en **3 zones** :
   - `validated` (confiance ≥ 0.6) : pré-rempli, modifiable
   - `lowConfidence` (confiance < 0.6) : à vérifier plus attentivement
   - `studentsWithoutGrade` : élèves de la classe sans ligne détectée → saisie manuelle requise
   - `unresolvedRows` : lignes détectées non rattachées à un élève (nom ambigu/absent) → à
     traiter manuellement ou ignorer
4. Une fois toutes les lignes traitées par l'enseignant, construire le tableau `grades` final
   (un élève = une valeur, `null` si absent) et appeler `submitValidatedGrades`.

### 7.4 Génération des bulletins (admin école)

Ordre strict à respecter dans l'UI :
1. `computeClassResults({schoolId, classId, periodId})` — bouton "Calculer les résultats".
   Affiche déjà les moyennes/rangs pour un premier aperçu.
2. Optionnel : `generateBulletinPDF` par élève pour prévisualiser avant confirmation
   (formulaire dynamique pour `discipline`/`travail`/`decision`, voir section 8).
3. `confirmAndStoreBulletins({schoolId, classId, periodId, disciplineByStudentId, travailByStudentId, decisionByStudentId})`
   une fois la classe entière validée — **irréversible** en pratique (les PDF sont stockés et
   remis aux élèves), à confirmer explicitement côté UI ("Cette action stockera définitivement
   les bulletins de toute la classe").
4. Après confirmation, lire `pdfStoragePath` sur chaque doc `/bulletins/{id}` et
   `/classBulletins/{id}` (voir section 9) pour proposer les téléchargements.

---

## 8. `bulletinTemplateConfig` — référence complète

Configurable par établissement via `configureAcademicPeriods` (`action: "updateBulletinTemplateConfig"`), **sans redéploiement de code**. Piloté par un formulaire d'administration à construire côté frontend (pas de valeurs en dur).

```jsonc
{
  "bulletinScope": "trimestriel",       // ou "annuel" — change le gabarit de rendu PDF
  "sequencesParPeriode": ["seq1", "seq2", "comp"], // pour "annuel" : exactement 6 clés pour obtenir le récapitulatif par trimestre (sinon juste ignoré, pas d'erreur)
  "regroupementParDomaine": true,       // true = gabarit "primaire" (domaines), false = gabarit "secondaire" (à plat)
  "domaines": [                          // uniquement les libellés d'affichage ; le regroupement réel suit le champ `category` de chaque matière (section 4)
    { "key": "sciences", "label": "Sciences" },
    { "key": "langues", "label": "Langues" }
  ],
  "seuilsAppreciation": [                // laisser vide [] pour désactiver l'appréciation qualitative (typiquement pour un établissement secondaire)
    { "min": 16, "label": "Expert" },
    { "min": 10, "label": "Acquis" },
    { "min": 0,  "label": "En cours d'acquisition" }
  ],
  "seuilReussite": 10,                   // note à partir de laquelle un élève compte dans le "% de réussite" du profil de classe
  "champsDiscipline": ["absencesTotales", "absencesNJ", "exclusions", "avertissementConduite", "blameConduite"],
  "mentionsTravail": ["tableauHonneur", "encouragement", "felicitation", "avertissementTravail", "blameTravail"], // uniquement affiché sur le gabarit "primaire"
  "decisionsConseilClasse": ["admis", "redouble"]
}
```

**Convention de saisie pour `discipline`/`travail`** (formulaires par élève avant
`generateBulletinPDF`/`confirmAndStoreBulletins`) : générer dynamiquement un champ par clé de
`champsDiscipline`/`mentionsTravail`. Par convention (non imposée techniquement, mais suivie par
le gabarit HTML) :
- les clés d'absences/compteurs (`absences*`, `exclusions`, `consignes`) attendent un **nombre**
  (défaut `0` si omis) ;
- les clés d'avertissement/blâme (`avertissement*`, `blame*`) et les mentions de travail
  attendent une chaîne `"Oui"`/`"Non"` (défaut `"Non"` si omis).

---

## 9. Génération et téléchargement des PDF

Deux régimes bien distincts — ne pas les confondre dans l'UI :

**PDF éphémères** (reçu d'inscription, reçu de paiement, fiche de notes vierge, aperçu de
bulletin) : renvoyés en base64 dans la réponse de la Cloud Function, **jamais stockés côté
serveur**. Regénérables à volonté (nouvel appel = nouveau PDF identique). Côté client :

```js
function downloadBase64Pdf(base64, fileName) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = fileName; a.click();
  URL.revokeObjectURL(url);
}
```

**PDF stockés** (bulletins confirmés, bulletin de classe consolidé) : uniquement après
`confirmAndStoreBulletins`. Le chemin est dans `pdfStoragePath` sur le document Firestore
correspondant ; obtenir un lien de téléchargement (les règles d'accès sont vérifiées par le
backend, voir `backend/functions/src/lib/fileAccess.js`) :

```js
const url = await backend.fileUrl(bulletin.pdfStoragePath);
```

---

## 10. Gestion des erreurs

Toutes les Cloud Functions renvoient des erreurs avec un message déjà rédigé en français,
directement affichable à l'utilisateur (`err.message`). Codes utilisés (`err.code` côté SDK
préfixé `functions/`) :

| Code | Signification | UI suggérée |
|---|---|---|
| `unauthenticated` | pas connecté / token expiré | rediriger vers le login |
| `permission-denied` | mauvais rôle, mauvaise école, ou enseignant non assigné | message d'erreur, pas de retry |
| `invalid-argument` | données manquantes/invalides côté formulaire | afficher `err.message` près du champ concerné |
| `not-found` | ressource inexistante (élève, classe, période...) | rafraîchir la liste |
| `failed-precondition` | règle métier bloquante (quota atteint, école suspendue, élève désinscrit, bulletins déjà en brouillon manquants...) | afficher `err.message` tel quel, souvent actionnable |
| `internal` | échec de l'appel IA (Gemini) ou erreur serveur imprévue | proposer de réessayer |

---

## 11. Points d'attention / pièges connus

- **Construire le front avec `VITE_API_URL`** pour la production : sans elle, il appelle les
  Cloud Functions, qui ne sont plus en service (voir le `README.md` racine).
- **Toujours passer `europe-west1`** à `getFunctions` (section 3.2), utilisé par les émulateurs.
- **`schoolId` n'est jamais implicite** côté backend : toujours le transmettre explicitement à
  chaque appel (le lire depuis les claims pour `admin_ecole`/`enseignant`, depuis la sélection
  d'établissement courante pour `superadmin`).
- **`assignments` sur `updateTeacherAssignments`** attend la liste **complète** des assignations
  souhaitées (remplace, ne fusionne pas) — envoyer aussi celles qu'on ne modifie pas.
- **`computeClassResults` doit être rappelé après toute correction de notes** — les bulletins
  `brouillon` ne se recalculent pas automatiquement.
- **Le regroupement par domaine du bulletin primaire suit `subject.category`**, pas
  `bulletinTemplateConfig.domaines[].matieres` (ce sous-champ, s'il est saisi, ne sert qu'à
  l'ergonomie d'un futur écran de configuration, pas au calcul réel — cf. section 4/8).
- Un compte enseignant a pour **ID de document Firestore son propre UID Auth** (pas un ID
  auto-généré) — utile pour lire directement `doc(db, "schools", schoolId, "teachers", auth.currentUser.uid)`.

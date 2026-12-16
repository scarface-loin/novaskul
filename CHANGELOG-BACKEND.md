# Changelog backend — à l'attention du frontend

Notifie les changements du backend qui affectent l'intégration frontend, en complément de
`FRONTEND-INTEGRATION-GUIDE.md` (qui reste la référence à jour - ce fichier ne liste que les
changements récents pour qu'ils ne passent pas inaperçus).

---

## 2026-12-16 — Production sur Render et Supabase

- Le backend tourne sur Render (`https://novaskul-api.onrender.com`), les fichiers sont chez
  Supabase Storage. Firebase ne garde qu'Auth, Firestore et Hosting ; les Cloud Functions ne sont
  plus en service (facturation désactivée).
- Le front doit être construit avec `VITE_API_URL` (et `PUBLIC_LEAD_ENDPOINT` pour le site), et
  passer par `backend.callable`, `backend.uploadFile` et `backend.fileUrl`.
- `backend.callable(nom, { timeout })` : attente réglable côté navigateur. La confirmation des
  bulletins d'une classe attend 310 s au lieu de 70.

---

## 2026-09-05 — Nouveau : rôles censeur/surveillant général + module Présences (hors cahier des charges initial)

Deux ajouts additifs, sans changement de comportement pour `admin_ecole`/`enseignant` existants :

**Rôles `censeur` et `surveillant_general`** — `admin_ecole` (le proviseur) reste le nom
technique inchangé du rôle proviseur. `censeur` a les mêmes droits que `admin_ecole` **sauf la
finance** (paiements/comptabilité/salaires restent `admin_ecole` seul) : classes/matières,
élèves, enseignants, notes/corrections, bulletins. `surveillant_general` gère uniquement le
contrôle des présences/absences (ci-dessous). Créés via la nouvelle Cloud Function
`createStaffAccount` (proviseur uniquement), stockés dans la nouvelle collection
`/schools/{schoolId}/staffAccounts/{uid}`. **Point d'attention pour l'UI** :
`claims.role` peut désormais valoir 4 valeurs côté établissement (`admin_ecole`, `censeur`,
`surveillant_general`, `enseignant`) au lieu de 2 — voir section 2.2 de
FRONTEND-INTEGRATION-GUIDE.md.

**Module Présences** (`scanAttendanceSheet`, `submitAttendance`, `configureAttendanceSettings`,
nouvelle collection `/schools/{schoolId}/attendance/{classId}_{date}`) — voir section 5 de
FRONTEND-INTEGRATION-GUIDE.md pour le détail complet. À noter : `scanAttendanceSheet` ne décode
**pas** de QR (contrairement à `processScannedGradeSheet`) — `classId`/`date` sont choisis
explicitement dans l'app avant la photo, donc déjà connus.

**Alerte SMS sur seuil d'absences (`onAttendanceWritten`)** : une entrée est écrite dans
`/schools/{schoolId}/smsLog` au franchissement de `attendanceConfig.alertThreshold` (défaut 4),
mais **aucun fournisseur SMS/WhatsApp n'est branché pour l'instant** (décision volontairement
reportée — `services/smsProvider.js` ne fait que journaliser). Ne pas afficher ces entrées comme
des SMS effectivement envoyés côté UI tant que ce point n'est pas rouvert.

**⚠️ Note pour le développeur frontend** — l'UI correspondante existe déjà dans `admin-school/`
(implémentée avec ce backend, pas encore testée en conditions réelles faute d'émulateur Firestore
fonctionnel sur cette machine — Java 21+ requis, seul Java 15 disponible ici) :
- `pages/admin-ecole/NewStaff.tsx` — création censeur/surveillant général, réservée au proviseur.
  **Manque volontairement** : pas de liste/édition du personnel d'encadrement une fois créé (seul
  l'écran de succès à la création affiche l'email/mot de passe temporaire) — à construire si
  besoin, même modèle que `Teachers.tsx`/`TeacherDetail.tsx`.
- `pages/surveillant/Appel.tsx` — écran du surveillant général (choix classe/date, saisie
  manuelle ou photo, écran de validation partagé). Statuts limités à présent/absent (pas de
  "retard").
- **À tester en priorité avant toute mise en prod** : le parcours complet censeur/SG (droits
  Firestore/Storage, bascule de rôle dans la nav) et la chaîne appel → seuil → `smsLog`, avec un
  émulateur Firestore fonctionnel (JDK 21+) ou directement sur le projet `nova-aura` en environ-
  nement de test.

**`toggleSchoolStatus`** désactive désormais aussi les comptes Auth de `staffAccounts` (censeur/
surveillant général) à la suspension d'un établissement, en plus de l'admin école et des
enseignants déjà couverts.

---

## 2026-09-04 — Nouveau : demande de correction de note (hors cahier des charges initial)

Nouvelle fonctionnalité, absente du cahier des charges V1 : un élève n'ayant pas de compte dans
ce système, l'enseignant ou l'admin école peut désormais signaler et proposer la correction
d'une note déjà validée **en son nom**, avec validation obligatoire par un admin école avant
application effective. Voir `FRONTEND-INTEGRATION-GUIDE.md` section 5 (module "Correction de
notes") pour le détail complet : `requestGradeCorrection`, `reviewGradeCorrection`,
`listGradeCorrectionRequests`, nouvelle collection `/gradeCorrectionRequests`.

**Point d'attention pour l'UI** : une correction approuvée peut rendre un bulletin déjà calculé
obsolète (`staleAfterCorrection: true` sur le doc bulletin concerné) - à afficher clairement,
aucun recalcul n'est automatique.

---

## 2026-09-04 — Correctif : `generateBulletinPDF`/`confirmAndStoreBulletins` renvoyaient 500

**Symptôme observé** : `generateBulletinPDF` (et potentiellement `confirmAndStoreBulletins`, même
cause) échouait systématiquement avec une erreur 500, sans rapport avec le code appelant côté
frontend.

**Cause** : `puppeteer` télécharge son propre Chromium à l'installation (`npm install`), mais sur
Cloud Functions 2nd Gen ce téléchargement a lieu pendant le build distant (Cloud Build) et ne
survit pas dans l'image du conteneur final déployé - d'où `Error: Could not find Chrome` au
runtime. Invisible en local/dev car le Chromium téléchargé sur la machine de développement, lui,
restait bien présent.

**Correctif** : remplacement de `puppeteer` par `puppeteer-core` + `@sparticuz/chromium` (binaire
Chromium empaqueté comme dépendance npm normale, donc correctement inclus par le build - solution
standard pour Puppeteer en environnement serverless). `generateBulletinPDF` est aussi passée de
512 MiB à 1 GiB de mémoire (le rendu avec ce Chromium consommait un peu plus que prévu :
542 Mio observés).

**Aucun changement de contrat d'API** - même entrée/sortie qu'avant, purement un correctif interne.
Testé de bout en bout contre la production (appel direct signé, PDF de 96 Ko reçu avec succès)
avant cette entrée.

---

## 2026-09-02 — QR code sur la fiche de notes vierge + changement de paramètre (⚠️ breaking)

**Ce qui change :** `generateEmptyGradeSheet` imprime maintenant un QR code en haut à droite de
la fiche, identifiant école/classe/matière/période/séquence. Utile si des fiches papier de
plusieurs classes/séquences se retrouvent mélangées.

**⚠️ Changement de signature (déjà déployé)** : `sequenceKey` est désormais **requis** en entrée
de `generateEmptyGradeSheet` :

```js
// avant
callable({ schoolId, classId, subjectId, periodId })

// maintenant
callable({ schoolId, classId, subjectId, periodId, sequenceKey })
```

`sequenceKey` doit être l'une des valeurs de `bulletinTemplateConfig.sequencesParPeriode` de
l'école (ex. `"seq1"`, `"seq2"`, `"comp"`). L'écran de génération de fiche doit donc proposer un
sélecteur de séquence, en plus de classe/matière/période.

**Pourquoi ce changement** : la fiche affichait auparavant toutes les séquences de la période sur
une seule feuille (colonnes SEQ1/SEQ2/COMP), mais `processScannedGradeSheet` et
`submitValidatedGrades` ne traitent qu'**une seule séquence à la fois**. Une fiche à colonnes
multiples n'aurait donc pas eu de correspondance claire une fois scannée. Une fiche = une
séquence, comme le reste du pipeline de saisie de notes.

**Mise à jour du 2026-09-02 (suite) — le décodage automatique est fait** : `processScannedGradeSheet`
décode maintenant le QR directement depuis la photo envoyée.

- `classId`/`subjectId` deviennent **optionnels** en entrée : s'ils sont omis, ils sont déduits du
  QR. `periodId`/`sequenceKey` (nouveaux paramètres optionnels) sont déduits de la même façon.
- La réponse inclut désormais `sheetInfo: {classId, subjectId, periodId, sequenceKey, detectedFromQr}`
  - à utiliser pour préremplir/confirmer le contexte de saisie plutôt que de se fier uniquement à
  ce que le frontend avait retenu depuis l'étape "générer la fiche".
- **⚠️ Nouveau comportement d'erreur** : si `classId` et/ou `subjectId` sont fournis en paramètres
  ET que le QR détecté sur la photo pointe vers une classe/matière différente, l'appel échoue
  maintenant avec `failed-precondition` ("Le QR de la fiche scannée correspond à une autre
  classe/matière que celle sélectionnée..."). Avant ce correctif, une telle incohérence passait
  silencieusement inaperçue (les notes auraient pu être enregistrées sous la mauvaise
  classe/matière si l'enseignant photographiait la mauvaise fiche par erreur). À gérer côté UI
  comme une erreur utilisateur classique (message explicite, on ne réessaie pas automatiquement).
- Fiches déjà imprimées avant le 2026-09-02 (sans QR) : `classId`/`subjectId` restent alors requis
  comme avant, aucune régression.

**Note technique (n'affecte pas le contrat d'API)** : le premier déploiement de cette fonctionnalité
a révélé qu'une dépendance de décodage d'image (`jimp`) mettait ~5s à se charger, ce qui a fait
échouer le déploiement (la CLI Firebase abandonne l'analyse du code au-delà de 10s) car
`index.js` importe tous les modules de toutes les fonctions de façon groupée. Corrigé en chargeant
`jimp`/`jsqr`/`puppeteer` paresseusement (au moment de l'appel plutôt qu'au démarrage) - sans
impact sur le comportement observable, mais amélioration du temps de démarrage à froid de
l'ensemble des fonctions.

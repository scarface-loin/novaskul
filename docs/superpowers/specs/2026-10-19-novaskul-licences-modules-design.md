# Novaskul : licences et espaces (sous-projet 2)

Date : 2026-10-19 · Statut : **BROUILLON, non validé par le propriétaire.** Aucun code avant validation.

Rédigé en l'absence du propriétaire, qui a délégué les choix. Chaque décision ci-dessous est une
**recommandation** ; les points qui demandent vraiment son avis sont regroupés en §11 (questions
ouvertes), avec la réponse retenue par défaut si rien n'est dit.

Références : vision `2026-10-18-novaskul-saas-vision.md` (offre, paliers, essais, écoles existantes),
spec vitrine `2026-10-18-novaskul-site-vitrine-design.md` (`packages/pricing`).

## 1. Objectif

Une école n'a accès qu'aux espaces qu'elle a payés (ou reçus en essai, ou gratuits au palier
Découverte). Concrètement :

- le **serveur refuse** toute action d'un espace non couvert (garde dans les Cloud Functions) ;
- l'**application école masque** les espaces non couverts et propose de les découvrir ;
- le **super-admin** accorde licences et essais, voit l'état de chaque école, et modifie les prix ;
- les **écoles existantes** gardent tout jusqu'à la fin de l'année scolaire en cours.

Hors périmètre : lanceur d'espaces et refonte visuelle (sous-projet 3), paiement Freemopay,
auto-inscription et rappels automatiques de renouvellement (sous-projet 4).

**Critère de réussite** : une école avec la seule licence Pédagogie peut saisir des notes et
produire des bulletins, ne voit pas la comptabilité, et un appel direct à `recordPayment` lui est
refusé avec un message clair ; le super-admin active Finances en moins d'une minute.

## 2. Vocabulaire

- **Socle** : établissement, classes, matières, périodes, élèves, inscriptions, enseignants. Toujours
  accessible tant que l'école est `active`.
- **Espace** : `pedagogie`, `finances`, `pilotage` (identifiants déjà fixés dans `packages/pricing`).
- **Licence** : un achat (ou un geste commercial) couvrant un ensemble d'espaces, un palier, et une
  période `[startsAt, endsAt)`.
- **Droit d'accès** (entitlement) : pour un espace donné, la date jusqu'à laquelle l'école y a accès,
  déduite de ses licences.

## 3. Correspondance fonctions ↔ espaces

| Espace | Cloud Functions gardées |
|---|---|
| Socle (aucune garde d'espace) | `registerStudent`, `extractRegistrationDocument`, `generateRegistrationReceipt`, `updateStudentStatus`, `configureClassSubjects`, `configureAcademicPeriods`, `createTeacherAccount`, `resetTeacherPassword`, `updateTeacherAssignments`, `setSchoolLogo` |
| Pédagogie | `generateEmptyGradeSheet`, `processScannedGradeSheet`, `submitValidatedGrades`, `requestGradeCorrection`, `reviewGradeCorrection`, `listGradeCorrectionRequests`, `computeClassResults`, `generateBulletinPDF`, `confirmAndStoreBulletins` ; et, après fusion de la PR #1, `submitAttendance`, `scanAttendanceSheet`, `configureAttendanceSettings` (voir Q4) |
| Finances | `setClassTuition`, `recordPayment`, `getStudentStatement`, `listOverdueStudents`, `setStaffSalary`, `recordSalaryPayment`, `addAccountingEntry`, `generateFinancialReport` |
| Pilotage | aucune aujourd'hui : le tableau de bord lit Firestore directement (garde côté interface seulement, voir §6) |
| Jamais gardée | `verifyBulletin` (un bulletin déjà remis doit rester vérifiable, licence ou pas), fonctions super-admin, `submitDemoRequest` |

## 4. Modèle de données

### 4.1 `/schools/{schoolId}/licences/{licenceId}` (nouvelle sous-collection)

```
espaces:       ['pedagogie', 'finances']   // 1 à 3, sans doublon
tierId:        'essentiel'                  // palier de packages/pricing
studentCap:    300                          // copie du maxStudents du palier au moment de l'octroi
period:        'trimestre' | 'annee' | 'personnalisee'
startsAt:      Timestamp
endsAt:        Timestamp                    // exclu
source:        'manuelle' | 'essai' | 'heritage' | 'freemopay'   // freemopay : sous-projet 4
amountXaf:     45000                        // entier, 0 pour un essai ou l'héritage
pricingVersion: 3                           // version de /config/pricing utilisée pour le devis
status:        'active' | 'annulee'
note:          string | null                // ex. « remise négociée »
createdAt, createdBy (uid super-admin), cancelledAt, cancelledBy
```

Lecture : super-admin et `admin_ecole` de l'école (historique de ses achats). Écriture : jamais
directe, uniquement par Cloud Functions (règle actuelle du dépôt).

### 4.2 Champs dénormalisés sur `/schools/{schoolId}`

```
entitlements: {
  pedagogie: { until: Timestamp | null, source: 'manuelle' | 'essai' | ... | null },
  finances:  { ... },
  pilotage:  { ... },
}
plan: { tierId: 'essentiel', studentCap: 300, paidUntil: Timestamp | null }
```

- `entitlements.{espace}.until` = le plus grand `endsAt` des licences **actives** contenant
  l'espace (`null` si aucune). Recalculé dans la même transaction que chaque octroi ou annulation,
  par une fonction pure `computeEntitlements(licences)`.
- Rien ne dépend d'une tâche planifiée : l'expiration est constatée au moment de la lecture
  (`until > maintenant`). Pas de cron à surveiller.
- `maxStudents` (existant) devient le plafond effectif : à chaque octroi, il est porté au
  `studentCap` le plus élevé des licences actives, ou à 50 (Découverte) s'il n'y en a aucune.
  `updateSchoolQuota` reste disponible pour une dérogation manuelle (Q6).

### 4.3 `/config/pricing` (nouveau document)

Contenu = le type `PricingConfig` actuel de `packages/pricing` + `version` (entier incrémenté à
chaque modification) + `updatedAt`, `updatedBy`. Lisible publiquement (ce sont les prix du site),
modifiable uniquement par `updatePricingConfig`. `defaultPricing` reste dans le paquet comme
valeur initiale et comme repli.

## 5. Règle d'accès à un espace

Fonction pure `espaceAccess(school, espace, nowMs)`, qui renvoie :

Les conditions sont évaluées dans cet ordre ; la première vraie l'emporte.

| Résultat | Condition | Effet |
|---|---|---|
| `actif` | `until > now` | accès complet |
| `grace` | `now` entre `until` et `until + 7 jours` | accès complet + bandeau « licence expirée, renouvelez » |
| `decouverte` | `currentStudentCount ≤ 50` | accès complet, gratuit |
| `lecture_seule` | l'école a eu l'espace (`until` non nul) mais la grâce est passée | données visibles, actions refusées |
| `verrouille` | l'espace n'a jamais été couvert | masqué ; page « Découvrir cet espace » |

Choix assumés :

- **Les données restent lisibles après expiration** (`lecture_seule`). Elles appartiennent à
  l'école ; ce qui est vendu, c'est le droit d'agir (saisir, scanner, générer). C'est aussi un
  argument de vente (« vos données restent à vous »).
- **À 50 élèves ou moins, les 3 espaces sont gratuits, sans condition** : une licence payante ne
  sert qu'aux écoles de plus de 50 élèves. C'est la règle la plus simple à afficher sur le site
  (« gratuit jusqu'à 50 élèves »). Une école qui passe de 50 à 51 élèves sans licence perd l'accès
  aux actions des espaces (pas à ses données), et l'inscription du 51ᵉ élève est déjà refusée par
  le quota (`maxStudents` = 50). Le passage est donc toujours un moment explicite. Voir Q2.

Cette fonction existe en deux copies : `backend/functions/src/lib/entitlements.js` (CommonJS) et
`packages/pricing/src/access.ts` (applications). Les deux suites de tests lisent le **même fichier
de cas** `packages/pricing/test/access-cases.json`, ce qui empêche les deux copies de diverger
(même principe que la validation dupliquée client/serveur de la vitrine). Raison : le dossier
`functions` est déployé seul par Firebase ; y brancher un paquet TypeScript du monorepo demande une
étape de compilation qu'on ne justifie pas pour 40 lignes.

## 6. Application des droits

### 6.1 Cloud Functions (autorité)

`lib/schoolGuard.js` gagne `loadSchoolForEspaceOrThrow(schoolId, espace)` : charge l'école, vérifie
`status === 'active'` (comme aujourd'hui), puis `espaceAccess`. Hors `actif`, `grace` et
`decouverte`, l'appel échoue en `failed-precondition` avec un code lisible par l'interface
(`details: { reason: 'espace_lecture_seule' | 'espace_verrouille', espace }`). Chaque fonction du
tableau §3 remplace `loadActiveSchoolOrThrow` par cette variante : une ligne par fonction.

Les fonctions de **lecture** de Finances (`getStudentStatement`, `listOverdueStudents`,
`generateFinancialReport`) restent permises en `lecture_seule`, cohérent avec « les données restent
lisibles » ; elles utilisent `{ allowReadOnly: true }`.

### 6.2 Règles Firestore : inchangées (écart assumé par rapport à la vision)

La vision prévoyait une garde aussi dans les règles. Recommandation : **ne pas le faire**. Toutes
les écritures passent déjà par les Cloud Functions, donc la garde serveur suffit pour tout ce qui
a de la valeur. Une garde dans les règles ne protégerait que la **lecture** de données que l'école
a elle-même saisies, ce qui contredit le choix « lecture seule après expiration ». Elle coûterait
aussi une lecture `get()` supplémentaire facturée à chaque requête. Voir Q3.

### 6.3 Application école (`admin-school`)

Changement minimal ; la vraie refonte est au sous-projet 3.

- Le hook `useEntitlements()` lit le document école (déjà chargé) et applique `espaceAccess`.
- Navigation : les entrées d'un espace `verrouille` disparaissent. En `lecture_seule`, elles restent
  avec un cadenas et les boutons d'action sont désactivés, avec une explication.
- Une route vers un espace verrouillé affiche une page « Découvrir l'espace X » (bénéfices, prix
  indicatif calculé avec `computeQuote`, bouton WhatsApp ou contact).
- Bandeau en tête : expiration dans 14 jours ou moins, période de grâce, lecture seule.
- Une erreur `failed-precondition` venue du serveur (cas d'un état périmé côté client) affiche le
  même message que le bandeau.
- Enseignants : seul l'espace Pédagogie les concerne. Sans Pédagogie active, leur écran d'accueil
  l'indique au lieu d'afficher des pages vides.

### 6.4 Super-admin

- **Fiche établissement → onglet « Licences »** : état des 3 espaces (pastilles `actif` / `grace` /
  ...), historique des licences, et les boutons « Accorder une licence », « Offrir un essai »,
  « Annuler ».
- **Formulaire d'octroi** : espaces, palier (pré-rempli d'après `currentStudentCount`), période
  (trimestre, année, ou dates libres), et montant. Le montant est pré-rempli par `computeQuote`
  avec la config Firestore, reste modifiable (remise négociée, palier « sur devis ») et une note
  est obligatoire si on le change.
- **Essai** : espaces + date de fin (14 jours proposés), montant 0, `source: 'essai'`.
- **Page « Tarifs »** : édition de `/config/pricing` (prix par palier et par espace, remises,
  arrondi) avec aperçu de quelques devis. Un message rappelle de redéployer le site vitrine
  (§7).
- **Liste des établissements** : colonne « Espaces » et filtre « expire sous 30 jours ». Ce filtre
  sert de rappel manuel en attendant les rappels automatiques du sous-projet 4.

## 7. Prix : de `packages/pricing/config` vers Firestore

- `/config/pricing` devient la source de vérité. L'application école et le super-admin la lisent
  au chargement, avec `defaultPricing` en repli.
- **Site vitrine** : il reste statique. Au build, un script lit `/config/pricing` par l'API REST
  publique (lecture publique, pas de clé), l'écrit dans un JSON consommé par le calculateur, et
  garde `defaultPricing` si la lecture échoue (le build ne casse jamais). Changer un prix demande
  donc un redéploiement du site. Les prix changent rarement, et cela garde le score Lighthouse
  intact (Q5).
- Le serveur **ne recalcule pas** les prix dans ce sous-projet : seul le super-admin (de confiance)
  saisit un montant. Le calcul côté serveur devient nécessaire au sous-projet 4 (paiement par
  l'école elle-même), qui tranchera comment partager `computeQuote` avec les fonctions.

## 8. Écoles existantes (migration)

Script `backend/scripts/backfill-licences.js`, idempotent, à lancer une fois. Pour chaque école :

- il crée une licence `source: 'heritage'`, 3 espaces, `amountXaf: 0`, du jour du lancement à la
  **fin de l'année scolaire en cours** : le 31 août de la seconde année de `academicYear` (par
  exemple `2026-2027` → 31/08/2027) ;
- il recalcule `entitlements` et `plan` ;
- il ne modifie pas `maxStudents` pour ces écoles (on ne réduit jamais un quota existant par
  script).

Le script tourne en mode « simulation » par défaut (affiche ce qu'il ferait) ; `--apply` pour
écrire. Le super-admin peut ensuite ajuster école par école.

## 9. Nouvelles Cloud Functions (module `licences`)

| Fonction | Rôle | Garde |
|---|---|---|
| `grantLicence` | crée une licence (manuelle ou essai), recalcule `entitlements`/`plan`/`maxStudents` en transaction | superadmin |
| `cancelLicence` | `status: 'annulee'`, recalcule ; jamais de suppression | superadmin |
| `updatePricingConfig` | valide (paliers croissants, entiers ≥ 0, remises entre 0 et 0,9) et écrit `/config/pricing` avec `version + 1` | superadmin |

`createSchool` gagne un paramètre facultatif `trial` (espaces + date de fin), pour qu'une
conversion depuis la page Prospects puisse démarrer directement en essai.

## 10. Tests

- `entitlements` / `access` : table de cas partagée (expiré, grâce, bornes de 50 élèves, licences
  qui se chevauchent, licence annulée, horloge à la seconde près).
- `computeEntitlements` : chevauchements, annulation de la licence la plus longue, aucun espace.
- Gardes : pour chaque fonction du §3, un test qui vérifie le refus hors droit d'accès, sur le
  modèle des tests existants (simulation de Firestore, sans émulateur).
- `updatePricingConfig` : validations refusées une par une.
- Script de migration : simulation sur un jeu d'écoles fictif, idempotence (deuxième passage =
  aucun changement).
- Applications : `useEntitlements` (tests unitaires), et un test de rendu de la navigation pour
  chacun des cinq états.

## 11. Questions ouvertes (réponse retenue par défaut entre crochets)

1. **Grâce après expiration** : combien de jours d'accès complet après `endsAt` ? [7 jours]
2. **Gratuité Découverte** : à 50 élèves ou moins, les 3 espaces sont-ils gratuits même si l'école
   achète aussi une licence ? [oui : à 50 élèves ou moins, tout est gratuit ; une licence ne sert
   qu'au-delà]
3. **Règles Firestore** : accepter de ne garder les espaces que dans les Cloud Functions et
   l'interface, sans garde de lecture dans les règles ? [oui, §6.2]
4. **Présences (PR #1)** : dans Pédagogie, ou dans le socle ? Les SMS aux parents coûtent de
   l'argent : faut-il les réserver à une licence payante, voire les facturer à part ?
   [Pédagogie ; SMS seulement avec une licence payante active, jamais en Découverte ni en essai]
5. **Prix du site** : accepter qu'un changement de prix demande un redéploiement du site vitrine
   (§7) ? [oui]
6. **Dépassement de palier** en cours de licence (l'école passe de 300 à 320 élèves) :
   [l'inscription du 301ᵉ élève est refusée avec « contactez-nous pour changer de palier » ; le
   super-admin accorde une licence au palier supérieur, au montant qu'il fixe ; pas de calcul
   automatique de prorata]
7. **Fin d'année des écoles existantes** : 31 août ? [31 août de la seconde année de
   `academicYear`]
8. **Licence par espace ou groupée** : une licence couvre-t-elle plusieurs espaces avec une seule
   date de fin (comme le devis du site) ? [oui, groupée ; on peut toujours ajouter une seconde
   licence pour un autre espace]
9. **Pilotage sans garde serveur** (le tableau de bord lit Firestore directement) : acceptable
   pour l'instant ? [oui ; les futures fonctions de statistiques côté serveur seront gardées]
10. **Enseignants et solde des élèves** : point relevé en relecture du sous-projet 1. Les
    enseignants peuvent lire le solde dû de leurs élèves (`totalPaid` et `balanceDue` sur le document élève). Faut-il le
    masquer, et faut-il le lier à Finances ? [à traiter ici : déplacer le solde hors du document
    élève lisible par les enseignants]
11. **Quota de scans IA par palier** (§13) : combien de scans Gemini par trimestre au palier
    Découverte et pendant un essai ? [Découverte : 30 par trimestre ; essai : 50 au total ;
    palier payant : sans limite stricte, avec une alerte au super-admin au-delà de
    2 scans par élève et par trimestre]
12. **Bulletins générés dans le navigateur** (§13) : accepter que le PDF soit fabriqué par le PC
    de l'école, le serveur ne faisant que signer ? [oui]

## 12. Découpage prévisionnel du plan

1. `access` + `computeEntitlements` + table de cas partagée.
2. `/config/pricing`, `updatePricingConfig`, lecture par les applications.
3. `grantLicence`, `cancelLicence`, `createSchool` avec essai.
4. Gardes dans les fonctions du §3.
5. Super-admin : onglet Licences, formulaire d'octroi, page Tarifs, colonne Espaces.
6. `admin-school` : `useEntitlements`, navigation, bandeaux, page « Découvrir ».
7. Build du site lisant `/config/pricing`.
8. Script de migration + procédure de lancement (README).
9. Compteur et quota de scans IA, journal de consommation de jetons.
10. Bulletins PDF générés dans le navigateur, signature seule côté serveur.

## 13. Maîtrise des coûts serveur

Le poste de coût principal est **Gemini** (scanner de notes et lecture des pièces d'inscription) :
il est payé à chaque scan et ne bénéficie d'aucun quota gratuit utile. Viennent loin derrière les
bulletins PDF (fonctions à 1 Gio de mémoire), puis le reste, couvert par le quota gratuit mensuel
des Cloud Functions à l'échelle visée.

**Quota de scans.** Chaque appel à `processScannedGradeSheet` ou à `extractRegistrationDocument`
incrémente `schools/{id}/usage/{trimestre}.aiScans` dans la même transaction que la vérification
du droit d'accès. Le quota dépend de la source du droit (Q11) : en cas de dépassement, l'erreur
est `failed-precondition` avec `reason: 'quota_scans'` et un message proposant la saisie manuelle
(toujours possible, sans IA).

**Mesure réelle.** `services/visionAI.js` enregistre les jetons consommés par chaque appel
(`usageMetadata` de la réponse Gemini) dans le même document d'usage. Le super-admin voit le
coût estimé par école et par trimestre, ce qui permet d'ajuster les prix et les quotas sur des
chiffres réels plutôt que sur des estimations. Le budget de réflexion (« thinking ») du modèle
est réglé au minimum utile : les jetons de réflexion sont facturés comme des jetons de sortie.

**Bulletins dans le navigateur.** La mise en page et le PDF sont produits côté client (à partir des
résultats déjà calculés). Le serveur ne garde qu'une fonction légère qui signe le jeton du
QR code et enregistre l'empreinte du bulletin, ce qui suffit à `verifyBulletin`. La fonction
Chromium à 1 Gio disparaît, et avec elle la dépendance `@sparticuz/chromium`.

**Hors code, à faire par le propriétaire.** Créer un budget avec alertes dans Google Cloud
(Facturation → Budgets et alertes), et une limite de dépense sur la clé Gemini si la console
le permet.

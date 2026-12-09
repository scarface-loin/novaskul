// Établissement de démonstration Novaskul : des données fictives cohérentes dans toutes les
// interfaces (application école pour chaque rôle, super-admin), pour essayer la plateforme ou
// la présenter à un prospect. Aucune donnée réelle.
//
// Contenu : « Collège bilingue Les Étoiles (démo) », secondaire, 6 classes, 5 matières, 3
// trimestres, 46 élèves (fiches, paiements et reçus), 4 enseignants affectés, notes des deux
// premières séquences du 1er trimestre, appels de la semaine avec absences, personnel et
// salaires, recettes et dépenses, demandes de correction, et 4 prospects pour le super-admin.
//
// Comptes (un par rôle) :
//   direction@demo.novaskul.com   chef d'établissement (toutes les interfaces de l'école)
//   censeur@demo.novaskul.com     censeur (sans Finances)
//   sg@demo.novaskul.com          surveillant général (appel, élèves)
//   prof@demo.novaskul.com        enseignant (mathématiques en 6e)
//   super@demo.novaskul.com       super-admin (seulement avec --super-admin)
//
// Utilisation, depuis backend/scripts (après `npm install`) :
//
//   Émulateurs (aucun risque) — mot de passe `demo1234` :
//     FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
//       node seedDemo.js --super-admin
//
//   Vrai projet Firebase — clé `serviceAccountKey.json` dans ce dossier (jamais commitée) :
//     node seedDemo.js --projet-reel
//   Le mot de passe est tiré au hasard et affiché à la fin (ou --mot-de-passe=...) : ces comptes
//   sont accessibles depuis Internet, `demo1234` serait deviné. Le compte super-admin de démo
//   n'est créé que sur demande (--super-admin) : il voit tous les établissements.
//
//   Tout supprimer (établissement, données, comptes de démo) : ajouter --supprimer.
//
// Le script peut être relancé : il remplace les données de démo par un jeu neuf.

const crypto = require('crypto');
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { defaultBulletinTemplateConfig } = require('../functions/src/config/constants');

const args = new Set(process.argv.slice(2).filter((a) => !a.includes('=')));
const kv = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.includes('=')).map((a) => a.replace(/^--/, '').split(/=(.*)/s).slice(0, 2))
);
const REAL = args.has('--projet-reel');
const REMOVE = args.has('--supprimer');
const WITH_SUPERADMIN = args.has('--super-admin');
const emulators = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);

if (!REAL && !emulators) {
  console.error(
    'Refusé : ni émulateurs (FIRESTORE_EMULATOR_HOST et FIREBASE_AUTH_EMULATOR_HOST) ni --projet-reel.\n' +
      'Voir l’en-tête de seedDemo.js.'
  );
  process.exit(1);
}
if (REAL && emulators) {
  console.error('Refusé : --projet-reel alors que les variables des émulateurs sont définies. Choisissez l’un ou l’autre.');
  process.exit(1);
}

if (REAL) {
  let account;
  try {
    account = require(path.join(__dirname, 'serviceAccountKey.json'));
  } catch {
    console.error(
      'serviceAccountKey.json introuvable dans backend/scripts/.\n' +
        'Console Firebase > Paramètres du projet > Comptes de service > Générer une nouvelle clé privée.'
    );
    process.exit(1);
  }
  initializeApp({ credential: cert(account), projectId: account.project_id });
} else {
  initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'nova-aura' });
}

const db = getFirestore();
const auth = getAuth();

const SCHOOL_ID = 'demo-les-etoiles';
const PASSWORD = REAL ? kv['mot-de-passe'] || `Demo-${crypto.randomBytes(6).toString('base64url')}` : 'demo1234';
const ACCOUNTS = [
  { key: 'direction', email: 'direction@demo.novaskul.com', name: 'Mme Ngo Bassa (direction)', claims: { role: 'admin_ecole', schoolId: SCHOOL_ID } },
  { key: 'censeur', email: 'censeur@demo.novaskul.com', name: 'M. Tchinda (censeur)', claims: { role: 'censeur', schoolId: SCHOOL_ID } },
  { key: 'sg', email: 'sg@demo.novaskul.com', name: 'M. Abega (surveillant général)', claims: { role: 'surveillant_general', schoolId: SCHOOL_ID } },
  { key: 'prof', email: 'prof@demo.novaskul.com', name: 'Paul Essomba', claims: { role: 'enseignant', schoolId: SCHOOL_ID } },
];
const SUPER = { key: 'super', email: 'super@demo.novaskul.com', name: 'Super-admin (démo)', claims: { role: 'superadmin' } };

// ---------------------------------------------------------------------------------------
// Données fictives
// ---------------------------------------------------------------------------------------

const CLASSES = [
  { id: '6e-a', name: '6e A', level: '6e', tuition: 85000, size: 10 },
  { id: '6e-b', name: '6e B', level: '6e', tuition: 85000, size: 9 },
  { id: '5e-a', name: '5e A', level: '5e', tuition: 90000, size: 8 },
  { id: '4e-a', name: '4e A', level: '4e', tuition: 95000, size: 7 },
  { id: '3e-a', name: '3e A', level: '3e', tuition: 100000, size: 7 },
  { id: '2nde-c', name: '2nde C', level: '2nde', tuition: 120000, size: 5 },
];
const SUBJECTS = [
  { id: 'francais', name: 'Français', coefficient: 4, category: 'Lettres' },
  { id: 'anglais', name: 'Anglais', coefficient: 3, category: 'Lettres' },
  { id: 'maths', name: 'Mathématiques', coefficient: 4, category: 'Sciences' },
  { id: 'svt', name: 'SVT', coefficient: 2, category: 'Sciences' },
  { id: 'histgeo', name: 'Histoire-Géographie', coefficient: 2, category: 'Sciences humaines' },
];
// Enseignants : le premier est le compte « prof@ » (son uid est connu après création).
const TEACHERS = [
  { id: 'prof', nom: 'ESSOMBA', prenom: 'Paul', email: 'prof@demo.novaskul.com', subjects: ['maths'], classes: ['6e-a', '6e-b'] },
  { id: 'demo-teacher-nguema', nom: 'NGUEMA', prenom: 'Martine', email: 'm.nguema@demo.novaskul.com', subjects: ['francais', 'anglais'], classes: ['6e-a', '6e-b', '5e-a'] },
  { id: 'demo-teacher-fouda', nom: 'FOUDA', prenom: 'Serge', email: 's.fouda@demo.novaskul.com', subjects: ['maths', 'svt'], classes: ['5e-a', '4e-a', '3e-a', '2nde-c'] },
  { id: 'demo-teacher-kamga', nom: 'KAMGA', prenom: 'Odile', email: 'o.kamga@demo.novaskul.com', subjects: ['francais', 'anglais', 'histgeo'], classes: ['4e-a', '3e-a', '2nde-c'] },
];
const NOMS = ['MBARGA', 'NKOULOU', 'FOTSO', 'NGONO', 'TCHOUMI', 'ETO', 'ABENA', 'KAMDEM', 'OWONA', 'BIYONG', 'NDZANA', 'TALLA', 'MEKONGO', 'ATANGANA'];
const PRENOMS_F = ['Awa', 'Brenda', 'Chantal', 'Danielle', 'Estelle', 'Grâce', 'Inès', 'Linda', 'Murielle', 'Raïssa'];
const PRENOMS_M = ['Arnaud', 'Boris', 'Cédric', 'Didier', 'Franck', 'Hervé', 'Junior', 'Kevin', 'Loïc', 'Steve'];
const METHODS = ['especes', 'mtn_momo', 'orange_money', 'especes'];

// Générateur déterministe : le même jeu de données à chaque exécution.
let seed = 42;
function rand() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}
const pick = (list) => list[Math.floor(rand() * list.length)];
const day = (iso) => Timestamp.fromDate(new Date(`${iso}T09:00:00Z`));

// ---------------------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------------------

/** Écrit par lots de 400 (limite Firestore : 500 opérations par lot). */
async function writeAll(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const [ref, data] of ops.slice(i, i + 400)) batch.set(ref, data);
    await batch.commit();
  }
}

async function upsertUser({ email, name, claims }) {
  let user = await auth.getUserByEmail(email).catch(() => null);
  if (user) await auth.updateUser(user.uid, { password: PASSWORD, displayName: name, disabled: false });
  else user = await auth.createUser({ email, password: PASSWORD, displayName: name, emailVerified: true });
  await auth.setCustomUserClaims(user.uid, claims);
  return user.uid;
}

async function removeDemo() {
  const school = db.doc(`schools/${SCHOOL_ID}`);
  if ((await school.get()).exists) await db.recursiveDelete(school);
  const leads = await db.collection('leads').where('demo', '==', true).get();
  await Promise.all(leads.docs.map((d) => d.ref.delete()));
  for (const a of [...ACCOUNTS, SUPER]) {
    const user = await auth.getUserByEmail(a.email).catch(() => null);
    if (user) await auth.deleteUser(user.uid);
  }
}

async function main() {
  const project = REAL ? 'projet réel' : 'émulateurs';
  if (REMOVE) {
    await removeDemo();
    console.log(`Démo supprimée (${project}).`);
    return;
  }

  // Jeu neuf à chaque exécution : les anciennes données de démo sont effacées d'abord.
  const schoolRef = db.doc(`schools/${SCHOOL_ID}`);
  if ((await schoolRef.get()).exists) await db.recursiveDelete(schoolRef);
  const oldLeads = await db.collection('leads').where('demo', '==', true).get();
  await Promise.all(oldLeads.docs.map((d) => d.ref.delete()));

  const uid = {};
  for (const a of ACCOUNTS) uid[a.key] = await upsertUser(a);
  if (WITH_SUPERADMIN) uid.super = await upsertUser(SUPER);

  const ops = [];
  const S = (p) => db.doc(`schools/${SCHOOL_ID}/${p}`);
  const teacherUid = (t) => (t.id === 'prof' ? uid.prof : t.id);

  // Personnel d'encadrement (censeur, surveillant général).
  ops.push([S(`staffAccounts/${uid.censeur}`), { nom: 'TCHINDA', prenom: 'Robert', email: 'censeur@demo.novaskul.com', telephone: '+237677000101', authUid: uid.censeur, role: 'censeur', status: 'actif' }]);
  ops.push([S(`staffAccounts/${uid.sg}`), { nom: 'ABEGA', prenom: 'Jean', email: 'sg@demo.novaskul.com', telephone: '+237677000102', authUid: uid.sg, role: 'surveillant_general', status: 'actif' }]);

  // Enseignants et affectations.
  const assignmentsOf = (t) => t.classes.flatMap((classId) => t.subjects.map((subjectId) => ({ classId, subjectId })));
  for (const t of TEACHERS) {
    ops.push([S(`teachers/${teacherUid(t)}`), {
      nom: t.nom, prenom: t.prenom, email: t.email, telephone: '+237699000200', authUid: teacherUid(t),
      assignments: assignmentsOf(t), assignedClassIds: t.classes, status: 'actif',
    }]);
  }
  const teacherFor = (classId, subjectId) =>
    TEACHERS.find((t) => t.classes.includes(classId) && t.subjects.includes(subjectId));

  // Périodes.
  [['t1', '1er trimestre', '2026-09-07', '2026-12-18'], ['t2', '2e trimestre', '2027-01-04', '2027-03-26'], ['t3', '3e trimestre', '2027-04-12', '2027-06-25']]
    .forEach(([id, label, startDate, endDate], i) => ops.push([S(`academicPeriods/${id}`), {
      label, type: 'trimestre', order: i + 1, startDate, endDate,
      sequences: [2 * i + 1, 2 * i + 2].map((n) => ({ key: `seq${n}`, label: `Séquence ${n}` })),
    }]));

  // Classes, matières, élèves, paiements, notes.
  let n = 0;
  let receipt = 0;
  let enrolled = 0;
  const students = [];
  const recettes = [];
  for (const c of CLASSES) {
    const titular = TEACHERS.find((t) => t.classes.includes(c.id));
    ops.push([S(`classes/${c.id}`), {
      name: c.name, level: c.level, effectif: c.size, classTeacherUid: teacherUid(titular), tuitionAmount: c.tuition,
      tuitionInstallments: [
        { label: '1re tranche', percentage: 50, dueDate: '2026-10-15' },
        { label: '2e tranche', percentage: 30, dueDate: '2027-01-15' },
        { label: '3e tranche', percentage: 20, dueDate: '2027-04-15' },
      ],
    }]);
    SUBJECTS.forEach((s, i) => {
      const t = teacherFor(c.id, s.id);
      ops.push([S(`classes/${c.id}/subjects/${s.id}`), { name: s.name, coefficient: s.coefficient, category: s.category, order: i, teacherUid: t ? teacherUid(t) : null }]);
    });

    for (let k = 0; k < c.size; k++) {
      n += 1;
      const id = `eleve-${String(n).padStart(3, '0')}`;
      const female = rand() < 0.5;
      const nom = pick(NOMS);
      const prenom = pick(female ? PRENOMS_F : PRENOMS_M);
      // Profils de paiement variés : à jour, première tranche, partiel, rien encore.
      const share = [1, 0.5, 0.5, 0.3, 0][n % 5];
      const paid = Math.round((c.tuition * share) / 500) * 500;
      const level = 0.35 + rand() * 0.6; // niveau de l'élève, pour des notes vraisemblables
      students.push({ id, classId: c.id, nom, prenom, level });
      enrolled += 1;
      ops.push([S(`students/${id}`), {
        matricule: `ETO-2627-${String(n).padStart(5, '0')}`,
        nom, prenom, sexe: female ? 'F' : 'M',
        // 6e : nés vers 2014, puis un an de plus par niveau.
        dateNaissance: `${2014 - ['6e', '5e', '4e', '3e', '2nde'].indexOf(c.level)}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rand() * 28)).padStart(2, '0')}`,
        lieuNaissance: pick(['Yaoundé', 'Douala', 'Bafoussam', 'Ebolowa', 'Garoua']),
        classId: c.id, isRepeater: rand() < 0.08,
        parent: { nom: `${pick(NOMS)} ${pick(PRENOMS_M)}`, telephone: `+2376${String(70000000 + n * 1371).slice(0, 8)}`, email: '' },
        registrationMethod: rand() < 0.3 ? 'capture_document' : 'saisie_manuelle',
        status: 'inscrit', totalPaid: paid, balanceDue: c.tuition - paid,
        absenceCount: 0, absenceAlertSent: false,
        createdAt: day('2026-09-02'), createdBy: uid.direction,
      }]);
      // Paiements : une ou deux opérations, reçus numérotés, recette en comptabilité.
      const parts = paid === 0 ? [] : paid === c.tuition ? [paid / 2, paid / 2] : [paid];
      parts.forEach((amount, j) => {
        receipt += 1;
        const payId = `paiement-${String(receipt).padStart(4, '0')}`;
        const date = j === 0 ? `2026-09-${String(3 + (n % 20)).padStart(2, '0')}` : `2026-10-${String(1 + (n % 14)).padStart(2, '0')}`;
        const label = j === 0 ? '1re tranche' : '2e tranche';
        ops.push([S(`students/${id}/payments/${payId}`), {
          amount, installmentLabel: label, paymentMethod: METHODS[(n + j) % METHODS.length],
          receiptNumber: String(receipt).padStart(6, '0'), recordedBy: uid.direction, paidAt: day(date),
        }]);
        recettes.push({ amount, date, payId, label: `Paiement pension - ${nom} ${prenom} (${label})` });
      });
    }
  }

  // Notes du 1er trimestre : séquences 1 et 2, validées.
  for (const st of students) {
    for (const s of SUBJECTS) {
      const t = teacherFor(st.classId, s.id);
      for (const seq of ['seq1', 'seq2']) {
        const raw = st.level * 20 + (rand() - 0.5) * 6;
        const value = Math.max(2, Math.min(19.5, Math.round(raw * 2) / 2));
        ops.push([S(`grades/${st.id}_${s.id}_t1_${seq}`), {
          studentId: st.id, classId: st.classId, subjectId: s.id, periodId: 't1', value, sequenceKey: seq,
          enteredVia: rand() < 0.4 ? 'scan_ia' : 'manuel', sourceImageStoragePath: null, confidenceScore: null,
          status: 'validee', enteredBy: t ? teacherUid(t) : uid.direction, enteredAt: day(seq === 'seq1' ? '2026-10-02' : '2026-10-16'),
        }]);
      }
    }
  }

  // Appels de la semaine (6e A, 6e B, 5e A), avec quelques absences.
  const absences = new Map();
  for (const classId of ['6e-a', '6e-b', '5e-a']) {
    for (const date of ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16']) {
      const entries = students.filter((s) => s.classId === classId).map((s) => {
        const absent = rand() < (s.level < 0.5 ? 0.25 : 0.06);
        if (absent) absences.set(s.id, (absences.get(s.id) || 0) + 1);
        return { studentId: s.id, status: absent ? 'absent' : 'present' };
      });
      ops.push([S(`attendance/${classId}_${date}`), { classId, date, entries, enteredVia: 'manuel', sourceImageStoragePath: null, enteredBy: uid.sg, enteredAt: day(date) }]);
    }
  }

  // Personnel rémunéré et salaires de septembre et octobre.
  const STAFF = [
    { id: 'staff-essomba', nom: 'ESSOMBA', prenom: 'Paul', fonction: 'Enseignant', salary: 120000, linkedTeacherId: uid.prof },
    { id: 'staff-nguema', nom: 'NGUEMA', prenom: 'Martine', fonction: 'Enseignante', salary: 115000, linkedTeacherId: 'demo-teacher-nguema' },
    { id: 'staff-fouda', nom: 'FOUDA', prenom: 'Serge', fonction: 'Enseignant', salary: 125000, linkedTeacherId: 'demo-teacher-fouda' },
    { id: 'staff-kamga', nom: 'KAMGA', prenom: 'Odile', fonction: 'Enseignante', salary: 115000, linkedTeacherId: 'demo-teacher-kamga' },
    { id: 'staff-mballa', nom: 'MBALLA', prenom: 'Rose', fonction: 'Secrétaire comptable', salary: 90000, linkedTeacherId: null },
    { id: 'staff-onana', nom: 'ONANA', prenom: 'Bertrand', fonction: 'Gardien', salary: 60000, linkedTeacherId: null },
  ];
  const depenses = [];
  for (const p of STAFF) {
    ops.push([S(`staff/${p.id}`), { nom: p.nom, prenom: p.prenom, fonction: p.fonction, linkedTeacherId: p.linkedTeacherId, salaryAmount: p.salary, paymentSchedule: 'mensuel' }]);
    for (const [month, date] of [['2026-09', '2026-09-30'], ['2026-10', null]]) {
      if (!date) continue; // octobre : pas encore payé (visible dans la comptabilité)
      const spId = `salaire-${p.id}-${month}`;
      ops.push([S(`salaryPayments/${spId}`), { staffId: p.id, month, amount: p.salary, paidAt: day(date), status: 'paye' }]);
      depenses.push({ category: 'salaire', amount: p.salary, date, related: spId, label: `Salaire ${month} - ${p.nom} ${p.prenom} (${p.fonction})` });
    }
  }
  depenses.push(
    { category: 'fournitures', amount: 185000, date: '2026-09-05', label: 'Craies, registres et fournitures de rentrée' },
    { category: 'electricite', amount: 42500, date: '2026-10-05', label: 'Facture ENEO septembre' },
    { category: 'entretien', amount: 35000, date: '2026-10-09', label: 'Réparation de tables-bancs (4e A)' },
    { category: 'evenement', amount: 60000, date: '2026-10-12', label: 'Journée d’intégration des 6e' }
  );
  let e = 0;
  for (const r of recettes) {
    e += 1;
    ops.push([S(`accountingEntries/ecriture-${String(e).padStart(4, '0')}`), { type: 'recette', category: 'pension', amount: r.amount, description: r.label, date: day(r.date), relatedPaymentId: r.payId }]);
  }
  ops.push([S('accountingEntries/ecriture-apee'), { type: 'recette', category: 'apee', amount: 150000, description: 'Cotisations APEE (association des parents)', date: day('2026-09-20') }]);
  for (const d of depenses) {
    e += 1;
    ops.push([S(`accountingEntries/ecriture-${String(e).padStart(4, '0')}`), { type: 'depense', category: d.category, amount: d.amount, description: d.label, date: day(d.date), ...(d.related ? { relatedPaymentId: d.related } : {}) }]);
  }

  // Demandes de correction : deux en attente, une approuvée.
  const corr = [
    { id: 'correction-1', st: students[0], cur: 8, req: 12, reason: 'Erreur de report sur la fiche scannée.', status: 'en_attente' },
    { id: 'correction-2', st: students[12], cur: 11, req: 14, reason: 'Copie retrouvée après la saisie : note à revoir.', status: 'en_attente' },
    { id: 'correction-3', st: students[3], cur: 5, req: 15, reason: 'Inversion avec un autre élève.', status: 'approuvee' },
  ];
  for (const c of corr) {
    ops.push([S(`gradeCorrectionRequests/${c.id}`), {
      gradeId: `${c.st.id}_maths_t1_seq1`, studentId: c.st.id, classId: c.st.classId, subjectId: 'maths', periodId: 't1', sequenceKey: 'seq1',
      currentValue: c.cur, requestedValue: c.req, reason: c.reason, requestedBy: uid.prof, status: c.status,
      ...(c.status === 'approuvee' ? { reviewedBy: uid.direction, reviewNote: 'Vérifié sur la copie.', reviewedAt: day('2026-10-10') } : {}),
      createdAt: day('2026-10-08'),
    }]);
  }

  // Compteurs (le prochain matricule et le prochain reçu suivent la démo).
  ops.push([S('counters/matricule'), { value: n }]);
  ops.push([S('counters/receipt'), { value: receipt }]);

  // L'établissement lui-même.
  ops.push([schoolRef, {
    name: 'Collège bilingue Les Étoiles (démo)', type: 'secondaire', code: 'ETO',
    ministryHeader: {
      ministere_fr: 'Ministère des Enseignements Secondaires', ministere_en: 'Ministry of Secondary Education',
      republique_fr: 'République du Cameroun', republique_en: 'Republic of Cameroon',
      devise_fr: 'Paix - Travail - Patrie', devise_en: 'Peace - Work - Fatherland',
    },
    address: 'Bastos, Yaoundé', phone: '+237 699 00 00 00', logoUrl: null, logoStoragePath: null,
    maxStudents: 300, currentStudentCount: enrolled, adminEmail: 'direction@demo.novaskul.com', adminUid: uid.direction,
    status: 'active', academicYear: '2026-2027', attendanceConfig: { alertThreshold: 4 },
    // Gabarit de bulletin par défaut du secondaire (config/constants.js des fonctions) :
    // nécessaire à la fiche de notes vierge du scanner et au calcul des bulletins.
    bulletinTemplateConfig: defaultBulletinTemplateConfig('secondaire'),
    plan: { tierId: 'essentiel' }, demo: true, createdBy: uid.direction, createdAt: day('2026-09-01'),
  }]);

  await writeAll(ops);

  // Compteurs d'absences, d'après les appels écrits.
  const absenceOps = [...absences].map(([id, count]) => [S(`students/${id}`), { absenceCount: count, absenceAlertSent: count >= 4 }]);
  for (let i = 0; i < absenceOps.length; i += 400) {
    const batch = db.batch();
    for (const [ref, data] of absenceOps.slice(i, i + 400)) batch.update(ref, data);
    await batch.commit();
  }

  // Prospects (page Prospects du super-admin).
  const LEADS = [
    { fullName: 'Hélène Mvondo', role: 'directeur', schoolName: 'Groupe scolaire La Réussite', city: 'Douala', schoolType: 'primaire', studentRange: '301-800', interests: ['pedagogie', 'finances'], status: 'nouveau', created: '2026-10-18' },
    { fullName: 'Samuel Ekane', role: 'fondateur', schoolName: 'Institut Saint-Michel', city: 'Buea', schoolType: 'secondaire', studentRange: '801-2000', interests: ['pedagogie', 'finances', 'pilotage'], status: 'contacte', created: '2026-10-15' },
    { fullName: 'Clarisse Ndongo', role: 'econome', schoolName: 'Collège Le Flambeau', city: 'Yaoundé', schoolType: 'secondaire', studentRange: '51-300', interests: ['finances'], status: 'demo_planifiee', created: '2026-10-11' },
    { fullName: 'Ibrahim Bello', role: 'directeur', schoolName: 'École Les Palmiers', city: 'Garoua', schoolType: 'primaire', studentRange: '51-300', interests: ['pedagogie'], status: 'perdu', created: '2026-10-02' },
  ];
  await writeAll(LEADS.map((l, i) => [db.doc(`leads/demo-prospect-${i + 1}`), {
    requestId: crypto.randomUUID(), fullName: l.fullName, role: l.role, schoolName: l.schoolName, city: l.city, schoolType: l.schoolType,
    studentRange: l.studentRange, interests: l.interests, phone: `+23769900${String(1000 + i * 37)}`, email: null,
    message: i === 0 ? 'Nous voulons arrêter la saisie des notes à la main dès ce trimestre.' : null,
    consent: true, locale: 'fr', sourcePage: '/tarifs', quote: null, status: l.status, notes: [], ipHash: 'demo',
    convertedSchoolId: null, notifiedAt: null, notifyError: null, demo: true,
    createdAt: day(l.created), updatedAt: day(l.created), expiresAt: new Date(Date.UTC(2027, 9, 1)),
  }]));

  console.log(`\nDémo prête (${project}) : « Collège bilingue Les Étoiles (démo) », ${enrolled} élèves, ${CLASSES.length} classes.`);
  console.log(`Mot de passe de tous les comptes : ${PASSWORD}\n`);
  for (const a of [...ACCOUNTS, ...(WITH_SUPERADMIN ? [SUPER] : [])]) console.log(`  ${a.email.padEnd(30)} ${a.name}`);
  if (REAL) console.log('\nPour tout retirer : node seedDemo.js --projet-reel --supprimer');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

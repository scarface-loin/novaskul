// Données de démonstration pour les ÉMULATEURS Firebase (jamais la production).
//
// Crée un établissement fictif complet (classes, matières, trimestres, élèves, enseignants,
// demandes de correction) et quatre comptes, un par rôle, pour essayer l'application école
// sans rien déployer. Le mot de passe de tous les comptes est `demo1234`.
//
//   direction@demo.novaskul.com   chef d'établissement (admin_ecole)
//   censeur@demo.novaskul.com     censeur
//   sg@demo.novaskul.com          surveillant général
//   prof@demo.novaskul.com        enseignant
//   super@demo.novaskul.com       super-admin (application super-admin)
//
// Utilisation (émulateurs Auth et Firestore démarrés depuis backend/) :
//   cd backend/scripts && npm install
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
//     node seedEmulators.js
//
// Le script refuse de tourner si ces deux variables ne sont pas définies : sans elles, l'Admin
// SDK viserait le vrai projet.

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('Refusé : FIRESTORE_EMULATOR_HOST et FIREBASE_AUTH_EMULATOR_HOST doivent être définis (émulateurs uniquement).');
  process.exit(1);
}

const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'nova-aura' });
const db = getFirestore();
const auth = getAuth();

const SCHOOL_ID = 'demo-les-etoiles';
const PASSWORD = 'demo1234';

const CLASSES = [
  { id: '6e-a', name: '6e A', level: '6e', tuitionAmount: 85000, size: 9 },
  { id: '6e-b', name: '6e B', level: '6e', tuitionAmount: 85000, size: 7 },
  { id: '5e-a', name: '5e A', level: '5e', tuitionAmount: 90000, size: 8 },
  { id: '4e-a', name: '4e A', level: '4e', tuitionAmount: 95000, size: 6 },
  { id: '3e-a', name: '3e A', level: '3e', tuitionAmount: 100000, size: 5 },
  { id: '2nde-c', name: '2nde C', level: '2nde', tuitionAmount: 120000, size: 4 },
];

const SUBJECTS = [
  { id: 'francais', name: 'Français', coefficient: 4 },
  { id: 'anglais', name: 'Anglais', coefficient: 3 },
  { id: 'maths', name: 'Mathématiques', coefficient: 4 },
  { id: 'svt', name: 'SVT', coefficient: 2 },
  { id: 'histoire', name: 'Histoire-Géographie', coefficient: 2 },
];

const NOMS = ['Mbarga', 'Nkoulou', 'Fotso', 'Ngono', 'Tchoumi', 'Eto', 'Abena', 'Kamga', 'Owona', 'Biyong', 'Ndzana', 'Talla'];
const PRENOMS_F = ['Awa', 'Brenda', 'Chantal', 'Danielle', 'Estelle', 'Grâce', 'Inès', 'Linda'];
const PRENOMS_M = ['Arnaud', 'Boris', 'Cédric', 'Didier', 'Franck', 'Hervé', 'Junior', 'Kevin'];

async function upsertUser(email, displayName, claims) {
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch {
    user = await auth.createUser({ email, password: PASSWORD, displayName });
  }
  await auth.setCustomUserClaims(user.uid, claims);
  return user.uid;
}

async function main() {
  const schoolRef = db.doc(`schools/${SCHOOL_ID}`);
  const batch = db.batch();

  const directionUid = await upsertUser('direction@demo.novaskul.com', 'Direction', { role: 'admin_ecole', schoolId: SCHOOL_ID });
  await upsertUser('censeur@demo.novaskul.com', 'Censeur', { role: 'censeur', schoolId: SCHOOL_ID });
  await upsertUser('sg@demo.novaskul.com', 'Surveillant général', { role: 'surveillant_general', schoolId: SCHOOL_ID });
  const profUid = await upsertUser('prof@demo.novaskul.com', 'Prof', { role: 'enseignant', schoolId: SCHOOL_ID });
  await upsertUser('super@demo.novaskul.com', 'Super-admin', { role: 'superadmin' });

  let studentCount = 0;
  let n = 0;
  for (const c of CLASSES) {
    batch.set(db.doc(`schools/${SCHOOL_ID}/classes/${c.id}`), {
      name: c.name,
      level: c.level,
      effectif: c.size,
      tuitionAmount: c.tuitionAmount,
      tuitionInstallments: [
        { label: '1re tranche', percentage: 50, dueDate: '2026-10-15' },
        { label: '2e tranche', percentage: 50, dueDate: '2027-01-15' },
      ],
    });
    SUBJECTS.forEach((s, i) =>
      batch.set(db.doc(`schools/${SCHOOL_ID}/classes/${c.id}/subjects/${s.id}`), {
        name: s.name,
        coefficient: s.coefficient,
        order: i,
        teacherUid: c.id.startsWith('6e') && s.id === 'maths' ? profUid : null,
      })
    );
    for (let k = 0; k < c.size; k++) {
      n += 1;
      const female = n % 2 === 0;
      const prenoms = female ? PRENOMS_F : PRENOMS_M;
      const paid = [c.tuitionAmount, c.tuitionAmount / 2, 0, c.tuitionAmount / 2][n % 4];
      batch.set(db.doc(`schools/${SCHOOL_ID}/students/eleve-${String(n).padStart(3, '0')}`), {
        matricule: `ETO26-${String(n).padStart(4, '0')}`,
        nom: NOMS[n % NOMS.length].toUpperCase(),
        prenom: prenoms[n % prenoms.length],
        sexe: female ? 'F' : 'M',
        dateNaissance: `${2012 + (n % 5)}-0${1 + (n % 9)}-1${n % 9}`,
        classId: c.id,
        parent: { nom: `${NOMS[(n + 3) % NOMS.length]} (parent)`, telephone: `+2376900000${String(n).padStart(2, '0')}` },
        registrationMethod: 'saisie_manuelle',
        status: 'inscrit',
        totalPaid: paid,
        balanceDue: c.tuitionAmount - paid,
      });
      studentCount += 1;
    }
  }

  ['1er trimestre', '2e trimestre', '3e trimestre'].forEach((label, i) =>
    batch.set(db.doc(`schools/${SCHOOL_ID}/academicPeriods/t${i + 1}`), { label, type: 'trimestre', order: i + 1 })
  );

  const teachers = [
    { uid: profUid, nom: 'ESSOMBA', prenom: 'Paul', email: 'prof@demo.novaskul.com', classes: ['6e-a', '6e-b'] },
    { uid: 'demo-teacher-2', nom: 'NGUEMA', prenom: 'Martine', email: 'm.nguema@demo.novaskul.com', classes: ['5e-a', '4e-a'] },
    { uid: 'demo-teacher-3', nom: 'FOUDA', prenom: 'Serge', email: 's.fouda@demo.novaskul.com', classes: ['3e-a', '2nde-c'] },
  ];
  for (const t of teachers) {
    batch.set(db.doc(`schools/${SCHOOL_ID}/teachers/${t.uid}`), {
      nom: t.nom,
      prenom: t.prenom,
      email: t.email,
      telephone: '+237699000000',
      authUid: t.uid,
      assignments: t.classes.map((classId) => ({ classId, subjectId: 'maths' })),
      assignedClassIds: t.classes,
      status: 'actif',
    });
  }

  const now = Timestamp.now();
  [
    { id: 'corr-1', studentId: 'eleve-001', classId: '6e-a', currentValue: 8, requestedValue: 12, reason: 'Erreur de report sur la fiche scannée.' },
    { id: 'corr-2', studentId: 'eleve-012', classId: '6e-b', currentValue: null, requestedValue: 14, reason: 'Note oubliée, élève absent le jour du scan.' },
  ].forEach((r) =>
    batch.set(db.doc(`schools/${SCHOOL_ID}/gradeCorrectionRequests/${r.id}`), {
      gradeId: `${r.classId}_maths_t1_${r.studentId}`,
      studentId: r.studentId,
      classId: r.classId,
      subjectId: 'maths',
      periodId: 't1',
      sequenceKey: 'seq1',
      currentValue: r.currentValue,
      requestedValue: r.requestedValue,
      reason: r.reason,
      requestedBy: profUid,
      status: 'en_attente',
      createdAt: now,
    })
  );

  batch.set(schoolRef, {
    name: 'Collège bilingue Les Étoiles',
    type: 'secondaire',
    code: 'ETO',
    address: 'Bastos, Yaoundé',
    phone: '+237 699 00 00 00',
    logoUrl: null,
    maxStudents: 60,
    currentStudentCount: studentCount,
    adminEmail: 'direction@demo.novaskul.com',
    adminUid: directionUid,
    status: 'active',
    academicYear: '2026-2027',
    createdAt: now,
  });

  await batch.commit();
  console.log(`Établissement « ${SCHOOL_ID} » créé : ${studentCount} élèves, ${CLASSES.length} classes. Mot de passe des comptes : ${PASSWORD}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

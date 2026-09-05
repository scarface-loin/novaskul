// Script one-shot pour créer le tout premier compte superadmin.
//
// Aucune Cloud Function ne peut le faire : createSchool/createTeacherAccount exigent déjà
// d'être authentifié avec le rôle immédiatement supérieur, et il n'existe aucun rôle au-dessus
// de superadmin (cf. FRONTEND-INTEGRATION-GUIDE.md section 2.4). Ce script utilise directement
// l'Admin SDK, en dehors de toute Cloud Function - à exécuter UNE SEULE FOIS par environnement
// (dev/prod), localement.
//
// Prérequis :
//   1. cd backend/scripts && npm install
//   2. Télécharger une clé de compte de service : Console Firebase > Paramètres du projet >
//      Comptes de service > Générer une nouvelle clé privée. Enregistrer le fichier téléchargé
//      dans ce dossier sous le nom exact `serviceAccountKey.json` (déjà exclu de git - ne
//      JAMAIS le committer, c'est une clé d'accès admin complète au projet).
//
// Utilisation :
//   node bootstrapSuperadmin.js --email=admin@nova-aura.app --password=UnMotDePasseSolide123!
//
// Le mot de passe apparaîtra en clair dans l'historique du terminal : à changer depuis la
// console Firebase (Authentication) après le premier login si cela pose problème, ou à générer
// avec un gestionnaire de mots de passe avant de le saisir.

const path = require('path');

function parseArgs() {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    if (match) args[match[1]] = match[2];
  }
  return args;
}

async function main() {
  const { email, password } = parseArgs();

  if (!email || !password) {
    console.error('Usage : node bootstrapSuperadmin.js --email=admin@example.com --password=...');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Le mot de passe doit faire au moins 8 caractères.');
    process.exit(1);
  }

  let serviceAccount;
  try {
    serviceAccount = require(path.join(__dirname, 'serviceAccountKey.json'));
  } catch {
    console.error(
      "Fichier serviceAccountKey.json introuvable dans backend/scripts/.\n" +
      'Console Firebase > Paramètres du projet > Comptes de service > Générer une nouvelle clé privée.'
    );
    process.exit(1);
  }

  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

  const existing = await admin.auth().getUserByEmail(email).catch(() => null);
  if (existing) {
    console.error(
      `Un compte existe déjà pour ${email} (uid: ${existing.uid}).\n` +
      "Gérez-le depuis la console Firebase (Authentication) plutôt que de le recréer ici."
    );
    process.exit(1);
  }

  const user = await admin.auth().createUser({ email, password, displayName: 'Superadmin' });
  await admin.auth().setCustomUserClaims(user.uid, { role: 'superadmin' });

  console.log(`Superadmin créé avec succès.`);
  console.log(`  email : ${email}`);
  console.log(`  uid   : ${user.uid}`);
  console.log('Connectez-vous avec ces identifiants depuis l\'app super-admin.');
}

main().catch((err) => {
  console.error('Échec :', err.message);
  process.exit(1);
});

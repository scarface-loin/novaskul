// firebase-admin v13+ a retiré l'API "namespaced" (admin.firestore, admin.auth(),
// admin.storage(), admin.credential) au profit de l'API modulaire - cf.
// https://firebase.google.com/docs/admin/migrate. FieldValue est réexporté ici pour éviter de
// répéter cet import dans chaque module qui écrit un serverTimestamp()/increment().
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getStorage } = require('firebase-admin/storage');

// Sur Cloud Functions, les identifiants viennent de l'environnement. Le serveur autonome
// (server.js, hébergé ailleurs) reçoit la clé du compte de service dans
// FIREBASE_SERVICE_ACCOUNT (contenu JSON du fichier, jamais commité).
function appOptions() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return undefined;
  const account = JSON.parse(raw);
  return { credential: cert(account), projectId: account.project_id };
}

if (getApps().length === 0) {
  initializeApp(appOptions());
}

const db = getFirestore();
const auth = getAuth();
// STORAGE_DRIVER=supabase : fichiers chez Supabase (projet Firebase sans Cloud Storage, voir
// services/supabaseStorage.js). Sinon, Cloud Storage for Firebase.
const storage =
  process.env.STORAGE_DRIVER === 'supabase' ? require('../services/supabaseStorage').supabaseStorage : getStorage();

module.exports = { db, auth, storage, FieldValue, Timestamp };

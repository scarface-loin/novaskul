// firebase-admin v13+ a retiré l'API "namespaced" (admin.firestore, admin.auth(),
// admin.storage(), admin.credential) au profit de l'API modulaire - cf.
// https://firebase.google.com/docs/admin/migrate. FieldValue est réexporté ici pour éviter de
// répéter cet import dans chaque module qui écrit un serverTimestamp()/increment().
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getStorage } = require('firebase-admin/storage');

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore();
const auth = getAuth();
const storage = getStorage();

module.exports = { db, auth, storage, FieldValue, Timestamp };

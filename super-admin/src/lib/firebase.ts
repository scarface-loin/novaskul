// Initialisation Firebase - App "Superadmin" (gestion des établissements clients)
//
// Corrigé par rapport au snippet généré par la console Firebase (qui n'initialise que
// Analytics) : ajoute Auth, Firestore, Functions et Storage (nécessaire pour l'upload des logos
// d'établissement), indispensables pour parler au backend
// (voir FRONTEND-INTEGRATION-GUIDE.md à la racine du repo).
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { getStorage, connectStorageEmulator } from "firebase/storage";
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
// Les Cloud Functions sont déployées sur europe-west1, pas la région par défaut (us-central1) -
// ne pas omettre le 2e argument, sinon tous les appels échoueront (fonction introuvable).
export const functions = getFunctions(app, "europe-west1");
export const storage = getStorage(app);

// getAnalytics() jette une exception si le navigateur ne supporte pas measurement (Safari privé,
// bloqueurs de pub, environnement de test...) - toujours passer par isSupported().
export const analyticsPromise = isSupported().then((ok) => (ok ? getAnalytics(app) : null));

// Émulateurs en développement local (cf. `firebase emulators:start` dans backend/).
if (import.meta.env.DEV) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}

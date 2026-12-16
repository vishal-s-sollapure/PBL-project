import { initializeApp, getApps } from '/vendor/firebase/firebase-app.js';
import { getAuth, connectAuthEmulator } from '/vendor/firebase/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator } from '/vendor/firebase/firebase-firestore.js';
import { ENV_FIREBASE_CONFIG } from './env-config.js';

const firebaseConfig = {
  apiKey: ENV_FIREBASE_CONFIG.apiKey || '',
  authDomain: ENV_FIREBASE_CONFIG.authDomain || '',
  projectId: ENV_FIREBASE_CONFIG.projectId || '',
  storageBucket: ENV_FIREBASE_CONFIG.storageBucket || '',
  messagingSenderId: ENV_FIREBASE_CONFIG.messagingSenderId || '',
  appId: ENV_FIREBASE_CONFIG.appId || ''
};

/**
 * Checks whether essential Firebase client environment variables are configured.
 * Avoids silent failures when `.env` has not been created yet.
 */
export function isFirebaseConfigured() {
  const placeholders = ['your_api_key_here', 'your_project_id', 'your_app_id', ''];
  return (
    Boolean(firebaseConfig.apiKey) &&
    Boolean(firebaseConfig.authDomain) &&
    Boolean(firebaseConfig.projectId) &&
    Boolean(firebaseConfig.appId) &&
    !placeholders.includes(firebaseConfig.apiKey) &&
    !placeholders.includes(firebaseConfig.projectId) &&
    !placeholders.includes(firebaseConfig.appId)
  );
}

let app = null;
let auth = null;
let db = null;
let emulatorsConnected = false;

export function getFirebaseServices() {
  if (!isFirebaseConfigured()) {
    return { app: null, auth: null, db: null, configured: false };
  }

  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    if (ENV_FIREBASE_CONFIG.useEmulators && !emulatorsConnected) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectFirestoreEmulator(db, '127.0.0.1', 8080);
      emulatorsConnected = true;
    }
  }

  return { app, auth, db, configured: true };
}

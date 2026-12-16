import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile
} from '/vendor/firebase/firebase-auth.js';
import { getFirebaseServices } from './firebase-config.js';

/**
 * Maps Firebase Auth error codes to clear, user-friendly messages.
 */
export function mapAuthError(error) {
  const code = error?.code || '';
  const messages = {
    'auth/email-already-in-use': 'An account with this email address already exists.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Password must be at least 8 characters and include letters and numbers.',
    'auth/invalid-credential': 'Incorrect email or password. Please check your credentials.',
    'auth/user-not-found': 'No account found with this email address.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'Network error. Please check your internet connection.',
    'auth/user-disabled': 'This account has been disabled. Contact an administrator.'
  };
  return messages[code] || error?.message || 'Authentication failed. Please try again.';
}

function requireAuth() {
  const { auth, configured } = getFirebaseServices();
  if (!configured || !auth) {
    throw new Error('Firebase is not configured. Please set up your .env file first.');
  }
  return auth;
}

export async function registerWithEmail(email, password, displayName) {
  const auth = requireAuth();
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    await updateProfile(cred.user, { displayName });
  }
  return cred.user;
}

export async function loginWithEmail(email, password) {
  const auth = requireAuth();
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function logoutUser() {
  const { auth, configured } = getFirebaseServices();
  if (!configured || !auth) return;
  await signOut(auth);
}

export async function requestPasswordReset(email) {
  const auth = requireAuth();
  await sendPasswordResetEmail(auth, email);
}

export function subscribeAuthState(callback) {
  const { auth, configured } = getFirebaseServices();
  if (!configured || !auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

/**
 * Checks whether the signed-in user holds a verified Firebase Auth admin custom claim.
 */
export async function hasAdminClaim(user, forceRefresh = false) {
  if (!user) return false;
  const tokenResult = await user.getIdTokenResult(forceRefresh);
  return tokenResult?.claims?.admin === true;
}

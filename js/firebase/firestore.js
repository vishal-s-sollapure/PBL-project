import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from '/vendor/firebase/firebase-firestore.js';
import { getFirebaseServices } from './firebase-config.js';

export function requireDb() {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) {
    throw new Error('Cloud Firestore is not configured. Check your .env configuration.');
  }
  return db;
}

export function mapFirestoreError(error) {
  const code = error?.code || '';
  if (code === 'permission-denied') {
    return 'You do not have permission to perform this action.';
  }
  if (code === 'unavailable') {
    return 'Service temporarily unavailable. Please check your connection and retry.';
  }
  if (code === 'not-found') {
    return 'The requested record could not be found.';
  }
  return error?.message || 'Database operation failed. Please try again.';
}

export {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
};

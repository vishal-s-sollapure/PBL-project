import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import {
  normalizeText,
  normalizeIndianPhone,
  validateIndianPhone,
  isRequired
} from '../utils/validation.js';
import { buildUserProfilePayload } from '../utils/payloads.js';

export { buildUserProfilePayload };

export async function createUserProfile(data) {
  const db = requireDb();
  const payload = buildUserProfilePayload(data);
  await setDoc(doc(db, 'users', payload.uid), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return payload;
}

export async function getUserProfile(uid) {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Updates only user-editable profile fields (never modifies uid, email, role, isActive).
 */
export async function updateUserProfile(uid, { fullName, phoneNumber, city, locality, contactConsent }) {
  const db = requireDb();
  if (!isRequired(fullName)) throw new Error('Full name is required.');
  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) throw new Error(phoneErr);
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Area or locality is required.');

  const updates = {
    fullName: normalizeText(fullName),
    phoneNumber: normalizeIndianPhone(phoneNumber),
    city: normalizeText(city),
    locality: normalizeText(locality),
    contactConsent: Boolean(contactConsent),
    updatedAt: serverTimestamp()
  };

  await updateDoc(doc(db, 'users', uid), updates);
  return updates;
}

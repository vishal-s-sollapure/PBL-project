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
  validateEmail,
  validateIndianPhone,
  validateRole,
  isRequired
} from '../utils/validation.js';

/**
 * Builds and validates a `users/{uid}` document payload.
 * Exported separately so unit tests can verify invariants without a live Firestore DB.
 */
export function buildUserProfilePayload({
  uid,
  fullName,
  email,
  phoneNumber,
  role,
  city,
  locality,
  contactConsent
}) {
  if (!isRequired(uid)) throw new Error('User ID is required.');
  if (!isRequired(fullName)) throw new Error('Full name is required.');

  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) throw new Error(phoneErr);

  const roleErr = validateRole(role);
  if (roleErr) throw new Error(roleErr);

  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Area or locality is required.');
  if (contactConsent !== true) throw new Error('Explicit consent is required.');

  return {
    uid: normalizeText(uid),
    fullName: normalizeText(fullName),
    email: normalizeText(email).toLowerCase(),
    phoneNumber: normalizeIndianPhone(phoneNumber),
    role,
    city: normalizeText(city),
    locality: normalizeText(locality),
    isActive: true,
    contactConsent: Boolean(contactConsent)
  };
}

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

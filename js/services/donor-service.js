import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import {
  DONOR_AVAILABILITIES,
  normalizeText,
  normalizeLocationKey,
  validateBloodGroup,
  isRequired
} from '../utils/validation.js';

/**
 * Builds non-sensitive `donorProfiles/{uid}` payload.
 * Never includes phoneNumber, email, or exact street address.
 */
export function buildDonorProfilePayload({
  userId,
  displayName,
  bloodGroup,
  availability = 'available',
  city,
  locality,
  contactConsent = true
}) {
  if (!isRequired(userId)) throw new Error('User ID is required.');
  if (!isRequired(displayName)) throw new Error('Display name is required.');

  const bgErr = validateBloodGroup(bloodGroup);
  if (bgErr) throw new Error(bgErr);

  if (!DONOR_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid donor availability status.');
  }
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Approximate locality is required.');

  const cleanCity = normalizeText(city);
  const cleanLocality = normalizeText(locality);

  return {
    userId: normalizeText(userId),
    displayName: normalizeText(displayName),
    bloodGroup,
    availability,
    city: cleanCity,
    cityNormalized: normalizeLocationKey(cleanCity),
    locality: cleanLocality,
    localityNormalized: normalizeLocationKey(cleanLocality),
    contactConsent: Boolean(contactConsent)
  };
}

export async function upsertDonorProfile(uid, data) {
  const db = requireDb();
  const payload = buildDonorProfilePayload({ ...data, userId: uid });
  await setDoc(
    doc(db, 'donorProfiles', uid),
    {
      ...payload,
      lastAvailabilityUpdate: serverTimestamp(),
      profileUpdatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return payload;
}

export async function getDonorProfile(uid) {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'donorProfiles', uid));
  return snap.exists() ? snap.data() : null;
}

export async function updateDonorAvailability(uid, availability) {
  if (!DONOR_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid donor availability option.');
  }
  const db = requireDb();
  await updateDoc(doc(db, 'donorProfiles', uid), {
    availability,
    lastAvailabilityUpdate: serverTimestamp(),
    profileUpdatedAt: serverTimestamp()
  });
}

/**
 * Searches donorProfiles using Firestore equality filters and client-side locality prefix/substring match.
 */
export async function searchDonors({ bloodGroup = '', city = '', locality = '', availability = '' } = {}) {
  const db = requireDb();
  const constraints = [];

  if (bloodGroup) constraints.push(where('bloodGroup', '==', bloodGroup));
  if (city) constraints.push(where('cityNormalized', '==', normalizeLocationKey(city)));
  if (availability) constraints.push(where('availability', '==', availability));
  constraints.push(limit(100));

  const q = query(collection(db, 'donorProfiles'), ...constraints);
  const snap = await getDocs(q);

  const localityKey = normalizeLocationKey(locality);
  const results = [];
  snap.forEach((docSnap) => {
    const item = docSnap.data();
    if (localityKey && !(item.localityNormalized || '').includes(localityKey)) {
      return;
    }
    results.push(item);
  });

  return results;
}

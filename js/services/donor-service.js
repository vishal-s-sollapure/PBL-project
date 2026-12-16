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
  normalizeLocationKey
} from '../utils/validation.js';
import { buildDonorProfilePayload } from '../utils/payloads.js';

export { buildDonorProfilePayload };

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
 * Searches donorProfiles using a single-field Firestore equality filter (avoids missing
 * composite index errors before index deployment) and applies remaining filters cleanly.
 */
export async function searchDonors({ bloodGroup = '', city = '', locality = '', availability = '' } = {}) {
  const db = requireDb();
  const cityKey = normalizeLocationKey(city);
  const localityKey = normalizeLocationKey(locality);
  const constraints = [];

  if (bloodGroup) {
    constraints.push(where('bloodGroup', '==', bloodGroup));
  } else if (cityKey) {
    constraints.push(where('cityNormalized', '==', cityKey));
  } else if (availability) {
    constraints.push(where('availability', '==', availability));
  }
  constraints.push(limit(200));

  const q = query(collection(db, 'donorProfiles'), ...constraints);
  const snap = await getDocs(q);

  const results = [];
  snap.forEach((docSnap) => {
    const item = docSnap.data();
    if (bloodGroup && item.bloodGroup !== bloodGroup) return;
    if (cityKey && !(item.cityNormalized || '').includes(cityKey)) return;
    if (availability && item.availability !== availability) return;
    if (localityKey && !(item.localityNormalized || '').includes(localityKey)) return;
    results.push(item);
  });

  return results;
}

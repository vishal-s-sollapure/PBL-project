import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import { VOLUNTEER_AVAILABILITIES } from '../utils/validation.js';
import { buildVolunteerProfilePayload } from '../utils/payloads.js';

export { buildVolunteerProfilePayload };

export async function upsertVolunteerProfile(uid, data, isNew = false) {
  const db = requireDb();
  const payload = buildVolunteerProfilePayload({ ...data, userId: uid });
  const record = {
    ...payload,
    updatedAt: serverTimestamp()
  };
  if (isNew) {
    record.createdAt = serverTimestamp();
  }
  await setDoc(doc(db, 'volunteerProfiles', uid), record, { merge: true });
  return payload;
}

export async function getVolunteerProfile(uid) {
  const db = requireDb();
  const snap = await getDoc(doc(db, 'volunteerProfiles', uid));
  return snap.exists() ? snap.data() : null;
}

export async function updateVolunteerAvailability(uid, availability) {
  if (!VOLUNTEER_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid volunteer availability status.');
  }
  const db = requireDb();
  await updateDoc(doc(db, 'volunteerProfiles', uid), {
    availability,
    updatedAt: serverTimestamp()
  });
}

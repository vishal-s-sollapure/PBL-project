import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import {
  VOLUNTEER_AVAILABILITIES,
  VOLUNTEER_TASK_TYPES,
  normalizeText,
  normalizeLocationKey,
  isRequired
} from '../utils/validation.js';

export function buildVolunteerProfilePayload({
  userId,
  displayName,
  assistanceTypes = [],
  city,
  locality,
  availability = 'available'
}) {
  if (!isRequired(userId)) throw new Error('User ID is required.');
  if (!isRequired(displayName)) throw new Error('Display name is required.');
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Area or locality is required.');
  if (!VOLUNTEER_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid volunteer availability status.');
  }

  const validTypes = Array.isArray(assistanceTypes)
    ? assistanceTypes.filter((t) => VOLUNTEER_TASK_TYPES.includes(t))
    : [];

  if (validTypes.length === 0) {
    throw new Error('Select at least one assistance category.');
  }

  const cleanCity = normalizeText(city);
  const cleanLocality = normalizeText(locality);

  return {
    userId: normalizeText(userId),
    displayName: normalizeText(displayName),
    assistanceTypes: validTypes,
    city: cleanCity,
    cityNormalized: normalizeLocationKey(cleanCity),
    locality: cleanLocality,
    localityNormalized: normalizeLocationKey(cleanLocality),
    availability
  };
}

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

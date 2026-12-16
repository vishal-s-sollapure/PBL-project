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
import { VOLUNTEER_AVAILABILITIES } from '../utils/validation.js';
import { buildVolunteerProfilePayload, buildVolunteerTaskPayload } from '../utils/payloads.js';
import { createNotification } from './notification-service.js';

export { buildVolunteerProfilePayload, buildVolunteerTaskPayload };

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

/**
 * Claims or declines an assistance task for a blood request using deterministic ID `{requestId}_{volunteerId}`.
 */
export async function claimOrDeclineVolunteerTask({
  requestId,
  requesterId,
  volunteerId,
  volunteerName = 'Emergency Volunteer',
  hospitalName = '',
  bloodGroup = '',
  taskType,
  taskStatus = 'in_progress',
  description = ''
}) {
  const db = requireDb();
  const payload = buildVolunteerTaskPayload({
    requestId,
    requesterId,
    volunteerId,
    hospitalName,
    bloodGroup,
    taskType,
    taskStatus,
    description
  });

  const taskId = `${payload.requestId}_${payload.volunteerId}`;
  const taskRef = doc(db, 'volunteerTasks', taskId);
  const existing = await getDoc(taskRef);
  if (existing.exists()) {
    throw new Error('You have already responded to this assistance request.');
  }

  await setDoc(taskRef, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  if (taskStatus !== 'declined' && requesterId !== volunteerId) {
    try {
      await createNotification({
        recipientId: requesterId,
        senderId: volunteerId,
        title: 'Volunteer offered coordination support',
        message: `${volunteerName} accepted ${taskType.replace(/_/g, ' ')} support for your request.`,
        type: 'volunteer_task',
        relatedDocumentId: requestId
      });
    } catch (err) {
      console.warn('Volunteer notification skipped:', err?.message);
    }
  }

  return { id: taskId, ...payload };
}

export async function updateVolunteerTaskStatus(taskId, taskStatus) {
  if (!['assigned', 'in_progress', 'completed', 'declined'].includes(taskStatus)) {
    throw new Error('Invalid volunteer task status.');
  }
  const db = requireDb();
  await updateDoc(doc(db, 'volunteerTasks', taskId), {
    taskStatus,
    updatedAt: serverTimestamp()
  });
}

export async function listVolunteerTasks(volunteerId) {
  const db = requireDb();
  const q = query(
    collection(db, 'volunteerTasks'),
    where('volunteerId', '==', volunteerId),
    limit(100)
  );
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return items;
}

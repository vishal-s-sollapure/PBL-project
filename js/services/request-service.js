import {
  collection,
  doc,
  addDoc,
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
  buildBloodRequestPayload,
  buildDonorResponsePayload,
  validateRequestStatusTransition
} from '../utils/payloads.js';
import {
  isRequired,
  normalizeText,
  normalizeLocationKey,
  validateUnits,
  validateRequiredDate,
  validateUrgency
} from '../utils/validation.js';
import { createNotification } from './notification-service.js';

export { buildBloodRequestPayload, buildDonorResponsePayload, validateRequestStatusTransition };

function sortByCreatedDesc(items) {
  return items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}

export async function createBloodRequest(data) {
  const db = requireDb();
  const payload = buildBloodRequestPayload(data);
  const ref = await addDoc(collection(db, 'bloodRequests'), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...payload };
}

export async function listRequestsByRequester(requesterId) {
  const db = requireDb();
  const q = query(
    collection(db, 'bloodRequests'),
    where('requesterId', '==', requesterId),
    limit(100)
  );
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  return sortByCreatedDesc(items);
}

export async function listActiveBloodRequests({ bloodGroup = '', city = '' } = {}) {
  const db = requireDb();
  const q = query(
    collection(db, 'bloodRequests'),
    where('status', 'in', ['open', 'in_progress']),
    limit(100)
  );
  const snap = await getDocs(q);
  const cityKey = normalizeLocationKey(city);

  const items = [];
  snap.forEach((docSnap) => {
    const item = { id: docSnap.id, ...docSnap.data() };
    if (bloodGroup && item.bloodGroup !== bloodGroup) return;
    if (cityKey && !(item.cityNormalized || '').includes(cityKey)) return;
    items.push(item);
  });
  return sortByCreatedDesc(items);
}

export async function updateBloodRequestDetails(
  requestId,
  { hospitalName, unitsRequested, requiredDate, urgency, notes }
) {
  const db = requireDb();
  if (!isRequired(hospitalName)) throw new Error('Hospital name is required.');
  const unitsNum = Number(unitsRequested);
  const unitsErr = validateUnits(unitsNum);
  if (unitsErr) throw new Error(unitsErr);
  const dateErr = validateRequiredDate(requiredDate);
  if (dateErr) throw new Error(dateErr);
  const urgErr = validateUrgency(urgency);
  if (urgErr) throw new Error(urgErr);

  await updateDoc(doc(db, 'bloodRequests', requestId), {
    hospitalName: normalizeText(hospitalName),
    unitsRequested: unitsNum,
    requiredDate: normalizeText(requiredDate),
    urgency,
    notes: normalizeText(notes).slice(0, 500),
    updatedAt: serverTimestamp()
  });
}

export async function transitionBloodRequestStatus(requestId, currentStatus, nextStatus) {
  const err = validateRequestStatusTransition(currentStatus, nextStatus);
  if (err) throw new Error(err);

  const db = requireDb();
  const updates = {
    status: nextStatus,
    updatedAt: serverTimestamp()
  };
  if (nextStatus === 'fulfilled' || nextStatus === 'cancelled') {
    updates.closedAt = serverTimestamp();
  }
  await updateDoc(doc(db, 'bloodRequests', requestId), updates);
}

/**
 * Creates a unique donor response `{requestId}_{donorId}` to prevent duplicates.
 */
export async function submitDonorResponse(data) {
  const db = requireDb();
  const payload = buildDonorResponsePayload(data);
  const responseId = `${payload.requestId}_${payload.donorId}`;
  const responseRef = doc(db, 'donorResponses', responseId);

  const existing = await getDoc(responseRef);
  if (existing.exists()) {
    throw new Error('You have already submitted a response for this blood request.');
  }

  await setDoc(responseRef, {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  // Notify requester in-app without failing the main response if notification fails
  try {
    const statusWord = payload.responseStatus === 'accepted' ? 'accepted' : 'declined';
    await createNotification({
      recipientId: payload.requesterId,
      senderId: payload.donorId,
      title: `Donor ${statusWord} blood request`,
      message: `${payload.donorName} (${payload.donorLocality}, ${payload.donorCity}) ${statusWord} your request.`,
      type: 'donor_response',
      relatedDocumentId: payload.requestId
    });
  } catch (err) {
    console.warn('Notification write skipped:', err?.message);
  }

  return { id: responseId, ...payload };
}

export async function withdrawDonorResponse(responseId) {
  const db = requireDb();
  await updateDoc(doc(db, 'donorResponses', responseId), {
    responseStatus: 'withdrawn',
    shareContact: false,
    sharedPhone: null,
    updatedAt: serverTimestamp()
  });
}

export async function listResponsesByRequester(requesterId) {
  const db = requireDb();
  const q = query(
    collection(db, 'donorResponses'),
    where('requesterId', '==', requesterId),
    limit(200)
  );
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  return sortByCreatedDesc(items);
}

export async function listResponsesForRequest(requestId, requesterId) {
  const all = await listResponsesByRequester(requesterId);
  return all.filter((item) => item.requestId === requestId);
}

export async function listResponsesByDonor(donorId) {
  const db = requireDb();
  const q = query(
    collection(db, 'donorResponses'),
    where('donorId', '==', donorId),
    limit(100)
  );
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  return sortByCreatedDesc(items);
}

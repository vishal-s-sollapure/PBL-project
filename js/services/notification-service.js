import {
  collection,
  doc,
  addDoc,
  getDocs,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import { normalizeText } from '../utils/validation.js';

export async function createNotification({
  recipientId,
  senderId,
  title,
  message,
  type = 'system',
  relatedDocumentId = ''
}) {
  const db = requireDb();
  const ref = await addDoc(collection(db, 'notifications'), {
    recipientId: normalizeText(recipientId),
    senderId: normalizeText(senderId),
    title: normalizeText(title).slice(0, 120),
    message: normalizeText(message).slice(0, 500),
    type,
    relatedDocumentId: normalizeText(relatedDocumentId),
    read: false,
    createdAt: serverTimestamp()
  });
  return ref.id;
}

export async function listUserNotifications(uid, maxItems = 25) {
  const db = requireDb();
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', uid),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({ id: docSnap.id, ...docSnap.data() });
  });
  items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return items;
}

export async function markNotificationRead(notificationId) {
  const db = requireDb();
  await updateDoc(doc(db, 'notifications', notificationId), { read: true });
}

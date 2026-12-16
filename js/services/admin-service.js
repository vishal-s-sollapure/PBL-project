import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  limit,
  serverTimestamp,
  requireDb
} from '../firebase/firestore.js';
import { buildAdminReportPayload } from '../utils/payloads.js';

export { buildAdminReportPayload };

export async function submitReport({ reportedBy, targetType, targetId, reason }) {
  const db = requireDb();
  const payload = buildAdminReportPayload({ reportedBy, targetType, targetId, reason });
  const ref = await addDoc(collection(db, 'adminReports'), {
    ...payload,
    createdAt: serverTimestamp()
  });
  return { id: ref.id, ...payload };
}

export async function listAllUsers(maxItems = 200) {
  const db = requireDb();
  const snap = await getDocs(query(collection(db, 'users'), limit(maxItems)));
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return items;
}

export async function listAllDonorProfiles(maxItems = 200) {
  const db = requireDb();
  const snap = await getDocs(query(collection(db, 'donorProfiles'), limit(maxItems)));
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  return items;
}

export async function listAllVolunteerProfiles(maxItems = 200) {
  const db = requireDb();
  const snap = await getDocs(query(collection(db, 'volunteerProfiles'), limit(maxItems)));
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  return items;
}

export async function listAllBloodRequests(maxItems = 200) {
  const db = requireDb();
  const snap = await getDocs(query(collection(db, 'bloodRequests'), limit(maxItems)));
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return items;
}

export async function listAdminReports(maxItems = 100) {
  const db = requireDb();
  const snap = await getDocs(query(collection(db, 'adminReports'), limit(maxItems)));
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  items.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  return items;
}

export async function setUserActiveStatus(uid, isActive) {
  const db = requireDb();
  const nextActive = Boolean(isActive);
  await updateDoc(doc(db, 'users', uid), {
    isActive: nextActive,
    updatedAt: serverTimestamp()
  });

  // Ensure suspended donors/volunteers are hidden from available discovery results
  if (!nextActive) {
    const [donorSnap, volSnap] = await Promise.all([
      getDoc(doc(db, 'donorProfiles', uid)),
      getDoc(doc(db, 'volunteerProfiles', uid))
    ]);
    if (donorSnap.exists()) {
      await updateDoc(doc(db, 'donorProfiles', uid), {
        availability: 'not_donating',
        profileUpdatedAt: serverTimestamp()
      });
    }
    if (volSnap.exists()) {
      await updateDoc(doc(db, 'volunteerProfiles', uid), {
        availability: 'unavailable',
        updatedAt: serverTimestamp()
      });
    }
  }
}

export async function moderateBloodRequestStatus(requestId, status) {
  if (!['open', 'in_progress', 'fulfilled', 'cancelled'].includes(status)) {
    throw new Error('Invalid status.');
  }
  const db = requireDb();
  const updates = { status, updatedAt: serverTimestamp() };
  if (status === 'fulfilled' || status === 'cancelled') {
    updates.closedAt = serverTimestamp();
  }
  await updateDoc(doc(db, 'bloodRequests', requestId), updates);
}

export async function reviewAdminReport(reportId, status, adminUid) {
  if (!['pending', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
    throw new Error('Invalid report status.');
  }
  const db = requireDb();
  await updateDoc(doc(db, 'adminReports', reportId), {
    status,
    reviewedBy: adminUid,
    updatedAt: serverTimestamp()
  });
}

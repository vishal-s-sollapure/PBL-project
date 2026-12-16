# Security Architecture & Firestore Rules — LifeLink

## 1. Security Principles

1. **Least Privilege & Authentication Gate:** No protected data (`users`, `donorProfiles`, `bloodRequests`, `donorResponses`, `volunteerProfiles`, `volunteerTasks`, `notifications`, `adminReports`) is readable or writable by unauthenticated users.
2. **Separation of PII from Searchable Discovery Data:** Phone numbers and emails are stored exclusively in `users/{userId}` (owner + admin only). Public donor search queries `donorProfiles/{userId}`, which holds only blood group, city, approximate locality, display name, and availability.
3. **Immutable Ownership & Role Integrity:** Users cannot modify `uid`, `email`, `role`, `isActive`, or `createdAt` in `users/{userId}`. Self-registration as `admin` is rejected both in frontend validation and in `firestore.rules` (`validRole(role)` only permits `'donor'`, `'requester'`, `'volunteer'`).
4. **Trusted Admin Claims:** Administrative permissions check `request.auth.token.admin == true` (Firebase Auth Custom Claims). Browser-supplied role strings or Firestore `role: 'admin'` edits are never trusted.
5. **Duplicate Response Prevention:** `donorResponses` documents must use the deterministic ID `{requestId}_{donorId}`. Firestore Security Rules verify `responseId == (request.resource.data.requestId + '_' + request.auth.uid)` and verify the target `bloodRequest` exists and is `open` or `in_progress`.

## 2. Admin Provisioning Procedure (Out-of-Band / Privileged)

Because client-side code must **never** contain Firebase Admin SDK credentials or grant admin rights to itself, an administrator account must be promoted from a trusted local machine or Cloud Function using the Firebase Admin SDK:

1. Create a standard Firebase Auth user in Firebase Console -> Authentication (or register via the app).
2. Download a temporary Service Account Key from **Firebase Console -> Project Settings -> Service Accounts** (never commit this file to Git; `.gitignore` already excludes `*firebase-adminsdk*.json` and `serviceAccountKey.json`).
3. Run a one-time Node.js Admin SDK snippet (outside the `dist/` bundle):
   ```js
   import { initializeApp, cert } from 'firebase-admin/app';
   import { getAuth } from 'firebase-admin/auth';
   import serviceAccount from './serviceAccountKey.json' with { type: 'json' };

   initializeApp({ credential: cert(serviceAccount) });
   await getAuth().setCustomUserClaims('<ADMIN_UID>', { admin: true });
   ```
4. The promoted admin must sign out and sign back in (or refresh their ID token) so the `admin: true` claim appears in `request.auth.token`.
5. Delete the temporary service account JSON from disk once provisioning is complete.

## 3. Known Limitations

- **Client-side Firestore queries without Cloud Functions:** Notifications are written by the acting authenticated user (e.g., a donor creating a response writes a notification for `requesterId`). Rules enforce `senderId == request.auth.uid` and `read == false` to prevent spoofing, while a future Cloud Functions enhancement can move notification fan-out server-side.
- **Emulator Rules Testing:** Local Firestore Emulator execution requires Java (JDK 11+) and `firebase-tools`. If Java is not installed locally, rules must be verified via the Firebase Console Rules Playground or after installing JDK + `firebase-tools`.

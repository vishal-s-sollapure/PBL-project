# LifeLink — Security Audit Report

**Audit Date:** December 16, 2026  
**Audited Targets:** [firestore.rules](file:///c:/Users/VISHAL/OneDrive/Desktop/Community%20Blood%20Donor%20%26%20Emerency%20Volunteer%20Network/firestore.rules), [firebase.json](file:///c:/Users/VISHAL/OneDrive/Desktop/Community%20Blood%20Donor%20%26%20Emerency%20Volunteer%20Network/firebase.json), [js/firebase/*](file:///c:/Users/VISHAL/OneDrive/Desktop/Community%20Blood%20Donor%20%26%20Emerency%20Volunteer%20Network/js/firebase/firebase-config.js), [js/utils/guards.js](file:///c:/Users/VISHAL/OneDrive/Desktop/Community%20Blood%20Donor%20%26%20Emerency%20Volunteer%20Network/js/utils/guards.js), [scripts/set-admin-claim.mjs](file:///c:/Users/VISHAL/OneDrive/Desktop/Community%20Blood%20Donor%20%26%20Emerency%20Volunteer%20Network/scripts/set-admin-claim.mjs), `dist/`

---

## 1. Security Controls Verified as Sound

| Control | Implementation Evidence | Status |
| --- | --- | --- |
| No Open Firestore Rules | `firestore.rules` contains zero `allow read, write: if true` rules (`tests/security-rules.test.js`). | **PASS** |
| Private PII Separation (`users` vs `donorProfiles`) | `users/{userId}` holds `email` and `phoneNumber`, readable only by `isOwner(userId) || isAdmin()` (`firestore.rules:70`). `donorProfiles/{userId}` omits phone and email (`js/utils/payloads.js:44-76`). | **PASS** |
| Self-Registration Admin Block & Role Immutability | `validRole(role)` allows only `['donor', 'requester', 'volunteer']`; `users` update rule enforces `request.resource.data.role == resource.data.role` and `isActive == resource.data.isActive` for owners (`firestore.rules:25-27, 88-99`). | **PASS** |
| Trusted Admin Custom-Claim Enforcement | Admin access uses `request.auth.token.admin == true` (`firestore.rules:16`) and `getIdTokenResult()` (`js/firebase/auth.js:80-84`), never client-supplied role fields. | **PASS** |
| No Admin SDK Secrets in Frontend Bundle | `tests/build-integrity.test.js` verified `dist/` excludes `.env`, `scripts/`, `serviceAccountKey.json`, and contains no `firebase-admin` or `PRIVATE KEY` strings. | **PASS** |
| XSS Output Escaping | Dynamic HTML templates pass user-supplied strings through `escapeHtml()` (`js/utils/formatters.js:5-12`). | **PASS** |
| Open-Redirect Prevention on Login `?next=` | `isSafeInternalNext(path)` restricts redirects to single-slash internal paths (`!path.startsWith('//')`, `js/pages/login.js:22-24`). | **PASS** |
| Hosting Security Headers | Live Hosting sends `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` (`firebase.json:10-24`). | **PASS** |

---

## 2. Security Vulnerabilities & Hardening Gaps Found

### [HIGH-1] Suspended Users Remain Visible in `donorProfiles`
- **Location:** `js/services/admin-service.js:69-75`, `firestore.rules:112-134`
- **Issue:** When an admin deactivates a user via `setUserActiveStatus(uid, false)`, only `users/{uid}.isActive` is updated. Their `donorProfiles/{uid}` document remains readable in `find-donors.html` with its previous `availability` (e.g., `available`), allowing requesters to waste time targeting a suspended account.
- **Mitigation:** Update `donorProfiles/{uid}.availability` (or delete/mark hidden) when an admin suspends a donor, or store `isAccountActive` synced by admin action.

### [HIGH-2] `volunteerTasks` Create Rule Lacks Request Existence & Deterministic ID Enforcement
- **Location:** `firestore.rules:241-248`
- **Issue:** Unlike `donorResponses` (which verifies `responseId == requestId + '_' + uid` and verifies the target `bloodRequest` exists with matching `requesterId`), `volunteerTasks` `allow create` only checks `request.resource.data.volunteerId == request.auth.uid || request.resource.data.requesterId == request.auth.uid`. Any active user could create arbitrary `volunteerTasks` documents referencing non-existent `requestId`s or another user's `requesterId`, gaining `read` access or creating duplicate tasks bypassing the client's deterministic ID convention.
- **Mitigation:** Enforce `taskId == (request.resource.data.requestId + '_' + request.auth.uid)` (when created by volunteer), `exists(/databases/$(database)/documents/bloodRequests/$(request.resource.data.requestId))`, and matching `requesterId` in `firestore.rules`.

### [MEDIUM-1] `bloodRequests` Update Rule Omits `unitsRequested`, `hospitalName`, `city`, `locality` Validation
- **Location:** `firestore.rules:154-163`
- **Issue:** `bloodRequests` `allow create` strictly validates `unitsRequested` (int `1..10`), `hospitalName` (1–160), `city` (1–80), and `locality` (1–120). `allow update` re-validates `bloodGroup`, `urgency`, and `status`, but omits string length and `unitsRequested` range checks. A direct Firestore API call from a malicious client could write `unitsRequested: 999` or empty `hospitalName` during an update.
- **Mitigation:** Mirror the `nonEmptyString` and `unitsRequested` int range checks inside `bloodRequests` `allow update`.

### [MEDIUM-2] `volunteerTasks` Update Rule Allows Reopening Terminal Tasks & Modifying Arbitrary Fields
- **Location:** `firestore.rules:250-259`
- **Issue:** A volunteer updating their own task can modify `taskType` or `description`, and can transition a `completed` or `declined` task back to `in_progress`.
- **Mitigation:** Restrict volunteer updates to `resource.data.taskStatus in ['assigned', 'in_progress']` and enforce immutable `taskType` and `createdAt`.

### [MEDIUM-3] `donorResponses` Update Rule Allows Re-enabling / Altering `sharedPhone` After `declined` or `withdrawn`
- **Location:** `firestore.rules:193-199`
- **Issue:** Rules allow any `validResponseStatus` (`accepted`, `declined`, `withdrawn`) on update without restricting terminal transitions or requiring `sharedPhone == null` when `shareContact == false`.
- **Mitigation:** Restrict donor `update` so `withdrawn` is terminal (or allow transition only from `accepted` → `withdrawn` with `request.resource.data.shareContact == false && request.resource.data.sharedPhone == null`).

### [MEDIUM-4] `users/{userId}` Admin Update Allows Modifying `email`/`role` Without Validation
- **Location:** `firestore.rules:100-105`
- **Issue:** The `isAdmin()` branch of `users/{userId}` `allow update` only checks `uid`, `createdAt`, and `isActive is bool` — it does not lock `email` or `role` or validate strings. Because `isAdmin()` is a trusted custom-claim admin, risk is low, but locking `uid`/`createdAt` and validating fields is cleaner defense-in-depth.

### [LOW-1] `notifications` Create Allows Spoofed `relatedDocumentId` / Cross-User Notification Noise
- **Location:** `firestore.rules:273-278`
- **Issue:** Any active user can create a notification for any `recipientId` (up to rate/abuse limits) as long as `senderId == request.auth.uid` and `read == false`. Without Cloud Functions, client-triggered notifications require this rule, so the risk is inherent to pure-client architecture and should be documented as a known trade-off.

### [LOW-2] Missing `Content-Security-Policy` (CSP) Header in `firebase.json`
- **Location:** `firebase.json:10-24`
- **Issue:** `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` are configured, but no `Content-Security-Policy` header is set on Hosting responses.

---

## 3. Emulator Verification Limitation

Because Java JDK 11+ is not installed on the development machine, `firestore.rules` has **not** been executed against the Firebase Emulator Suite (`@firebase/rules-unit-testing`). All rule evaluations above are based on static rule inspection, `tests/security-rules.test.js`, and live Firebase Hosting deployment compilation (`cloud.firestore: rules file firestore.rules compiled successfully`).

# LifeLink — Prioritised Bug Fix & Hardening Plan

**Audit Date:** December 16, 2026  
**Fix Status:** Items 2–10 (plus the `listResponsesByRequester` Firestore `list` rule fix discovered during live E2E testing) have been **implemented, verified (`npm test` 24/24 + live Firebase E2E), and deployed** to `https://lifelink-blood-network-53c1d.web.app/`.

---

## Priority 0 — Critical Verification & High-Impact Functional Bugs

### 1. Re-Verify Volunteer & Donor Response Writes After `firestore.rules` Patch
- **Status:** Rule patch (`allow get` handling `resource == null`) was already deployed, but **not yet re-verified** in Chrome after the user's earlier screenshot (`Missing or insufficient permissions.`).
- **Action:** Sign in as Volunteer and Donor on `https://lifelink-blood-network-53c1d.web.app` and execute full Accept / Decline / Complete / Withdraw flows while monitoring Chrome DevTools Console & Network tabs.

### 2. Handle Partial Registration Failure (Orphaned Auth User Without `users/{uid}`)
- **Files:** `js/pages/register.js:170-215`, `js/pages/login.js:31-40`, `js/utils/guards.js:17-37`
- **Problem:** If `registerWithEmail()` succeeds and `createUserProfile()` fails, the user remains signed into Firebase Auth with no `users/{uid}` document. Subsequent visits to `login.html` redirect to `/index.html`, and re-registration fails with `auth/email-already-in-use`.
- **Fix:**
  1. In `register.js`, if `createUserProfile` fails right after `registerWithEmail`, attempt cleanup (`await user.delete()`) or sign out and show a clear recovery prompt.
  2. In `login.js` & `guards.js`, if `session.user && !session.profile && !session.isAdmin`, do NOT silently redirect to `/index.html`—instead sign out or show a "Complete Profile" / recovery notice.

### 3. Hide/Deactivate `donorProfiles` When Admin Suspends a User
- **Files:** `js/services/admin-service.js:69-75`, `firestore.rules:124-133`
- **Problem:** Deactivating a user (`users/{uid}.isActive = false`) leaves their `donorProfiles/{uid}` active in `find-donors.html`.
- **Fix:** Allow `isAdmin()` to update `donorProfiles/{userId}.availability` (e.g., set to `'not_donating'` on suspension) inside `setUserActiveStatus` or delete the discovery doc via admin moderation.

---

## Priority 1 — Security Rules Hardening (`firestore.rules`)

### 4. Enforce `bloodRequests` Existence & Deterministic ID on `volunteerTasks` Create
- **File:** `firestore.rules:241-259`
- **Fix:** Mirror `donorResponses` verification: require `taskId == (request.resource.data.requestId + '_' + request.auth.uid)`, verify `bloodRequests/$(request.resource.data.requestId)` exists with matching `requesterId` and `status in ['open', 'in_progress']`, and restrict volunteer `update` to `resource.data.taskStatus in ['assigned', 'in_progress']` with immutable `taskType`.

### 5. Re-Validate `bloodRequests` Fields on Update & Tighten `donorResponses` Transitions
- **File:** `firestore.rules:154-163, 193-199`
- **Fix:** Validate `nonEmptyString(hospitalName, 160)` and `unitsRequested is int && unitsRequested >= 1 && unitsRequested <= 10` on `bloodRequests` update; ensure `donorResponses` update locks `shareContact == false && sharedPhone == null` when `responseStatus == 'withdrawn'`.

---

## Priority 2 — Functional & UX Defects

### 6. Remove Duplicate Dropdown Options & Disable Sibling Buttons in Volunteer/Donor Cards
- **Files:** `js/pages/volunteer-dashboard.js:226-234, 250-278`, `js/pages/donor-dashboard.js:205-237`
- **Problem:** `volunteer-dashboard.js` renders `preferredCategories` plus all 4 hardcoded `<option>` tags, duplicating options in the dropdown. Also, clicking `Accept` only disables the clicked button rather than all action buttons in that card.
- **Fix:** Deduplicate options using `new Set([...preferredCategories, ...VOLUNTEER_TASK_TYPES])`, and disable all `[data-opp-action]` / `[data-respond]` buttons within the card during async submission.

### 7. Display Hospital Name & Blood Group in Donor Response History and Volunteer Active Tasks
- **Files:** `js/pages/donor-dashboard.js:248-278`, `js/pages/volunteer-dashboard.js:94-126`
- **Problem:** History/task cards show `Request ID: 7f8a9b1c...` instead of human-readable hospital/blood-group context.
- **Fix:** Lookup matching request details from `activeRequestsCache` (or store lightweight `hospitalName` + `bloodGroup` metadata when creating `donorResponses` / `volunteerTasks`).

### 8. Fix Inconsistent City Search Matching & UTC-vs-IST Date Edge Case
- **Files:** `js/services/donor-service.js:65-85`, `js/pages/create-request.js:24`
- **Problem:** `searchDonors` uses exact Firestore equality on `cityNormalized` when `bloodGroup` is empty, vs substring `.includes()` when `bloodGroup` is selected. Also `new Date().toISOString().slice(0, 10)` uses UTC instead of local IST (`Asia/Kolkata`).
- **Fix:** Use a helper `getLocalTodayIso()` (`en-CA` in `Asia/Kolkata` or local `getFullYear/getMonth/getDate`) and make `city` filtering consistent.

### 9. Fix `navbar.js` Resize Listener Accumulation
- **File:** `js/components/navbar.js:88-98`
- **Problem:** Every `renderNavbar()` call registers a new anonymous `resize` listener on `window`.
- **Fix:** Use CSS media queries in `css/responsive.css` (plus a single delegated listener or cleanup controller) instead of inline `navMenu.style.display` + repeated `window.addEventListener('resize', ...)`.

---

## Priority 3 — Hardening & QA Automation

### 10. Add `Content-Security-Policy` Header in `firebase.json`
- **File:** `firebase.json`
- **Fix:** Add a strict `Content-Security-Policy` (`default-src 'self'`, allowing Firebase Auth/Firestore endpoints `https://*.googleapis.com`, `https://*.firebaseio.com`, `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com`).

### 11. Run Full Live Browser Walkthrough & Optional Emulator Rules Suite
- Enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) or conduct the manual checklist in `docs/demo-checklist.md` across all 4 roles on desktop & mobile viewports.
- *(Optional)* Install Java JDK 11+ to run automated `@firebase/rules-unit-testing` against the Firestore Emulator.

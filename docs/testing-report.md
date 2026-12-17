# Testing Report — LifeLink

**Project:** Community Blood Donor and Emergency Volunteer Network (LifeLink)  
**Test Date:** December 16, 2026  

> **Honesty & Accuracy Note:** Only tests actually executed and observed are marked `PASS` or `FAIL`. Live multi-user browser tests and Firebase Emulator rules execution that require external Chrome remote-debugging or Java JDK 11+ are explicitly recorded as `NOT EXECUTED` with exact prerequisites.

---

## 1. Automated Unit, Security-Invariant & Build-Integrity Tests

Executed via `npm test` (`node --test tests/*.test.js`): **23 / 23 Passed**.

| Test Case | Expected Result | Actual Result | Pass/Fail | Notes |
| --- | --- | --- | --- | --- |
| `validateEmail` | Accepts valid email; rejects empty/malformed email | Returned `null` for valid, error message for invalid | PASS | `tests/validation.test.js` |
| `validateIndianPhone` & `normalizeIndianPhone` | Strips `+91`/spaces; accepts 10 digits starting `6–9`; rejects others | Normalized `+91 98765 43210` to `9876543210`; rejected `5876543210` & `12345` | PASS | `tests/validation.test.js` |
| `validatePassword` | Enforces ≥8 chars with letters and numbers | Accepted `LifeLink123`; rejected short, letter-only, digit-only | PASS | `tests/validation.test.js` |
| `validateBloodGroup` | Allows only `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-` | All 8 accepted; `X+` rejected | PASS | `tests/validation.test.js` |
| `validateRole` | Permits `donor`, `requester`, `volunteer`; blocks `admin` | Rejected `admin` self-registration | PASS | `tests/validation.test.js` |
| `validateUnits` | Enforces integer `1..10` | Accepted `1`, `10`; rejected `0`, `11`, `2.5` | PASS | `tests/validation.test.js` |
| `validateRequiredDate` | Rejects past dates relative to today | Rejected `2026-12-15` when today is `2026-12-16` | PASS | `tests/validation.test.js` |
| `validateUrgency` | Permits `normal`, `urgent`, `critical` | Accepted valid; rejected `immediate` | PASS | `tests/validation.test.js` |
| `escapeHtml` & `maskIndianPhone` | Neutralizes `<script>` XSS characters; masks middle digits | Escaped tags; masked `9876543210` to `98XXXXXX10` | PASS | `tests/formatters.test.js` |
| `buildUserProfilePayload` | Normalizes email/phone, blocks `admin`, requires consent | Passed assertions and error throws | PASS | `tests/profiles.test.js` |
| `buildDonorProfilePayload` | Omits `phoneNumber` & `email`, normalizes city/locality keys | Verified phone/email absent; keys lowercased/trimmed | PASS | `tests/profiles.test.js` |
| `buildVolunteerProfilePayload` | Filters unsupported categories, requires ≥1 category | Filtered out `invalid_medical_task`; threw on empty array | PASS | `tests/profiles.test.js` |
| `buildBloodRequestPayload` | Validates units, non-past date, consent, initializes `open` | Verified payload and error throws | PASS | `tests/requests.test.js` |
| `validateRequestStatusTransition` | Allows valid transitions; blocks reopening `fulfilled`/`cancelled` | Blocked `fulfilled` → `open` and `cancelled` → `in_progress` | PASS | `tests/requests.test.js` |
| `buildDonorResponsePayload` | Blocks self-response; sets `sharedPhone` only if `shareContact: true` | Threw on `donorId === requesterId`; `sharedPhone: null` when unconsented | PASS | `tests/requests.test.js` |
| `buildVolunteerTaskPayload` & `buildAdminReportPayload` | Validates non-medical task types & `pending` initial report status | Rejected `draw_blood` task type; verified `status: 'pending'` | PASS | `tests/security-rules.test.js` |
| `firestore.rules` static security check | No open rules; custom-claim admin gate; role immutability; deterministic response ID | All security assertions passed | PASS | `tests/security-rules.test.js` |
| `dist/` build & secret exclusion check | All 10 HTML pages present; no `.env`, `scripts/`, or `serviceAccountKey.json` | Verified all 10 pages present and private files excluded | PASS | `tests/build-integrity.test.js` |
| `dist/` internal link & asset resolution | Every `/...` `href` and `src` resolves to a built file | All internal references resolved cleanly | PASS | `tests/build-integrity.test.js` |
| Frontend secret scan | No `firebase-admin` or `PRIVATE KEY` in `dist/js/**` | Clean across all JS modules | PASS | `tests/build-integrity.test.js` |

---

## 2. Production Bundle & HTTP Serving Verification

| Test Case | Expected Result | Actual Result | Pass/Fail | Notes |
| --- | --- | --- | --- | --- |
| `npm run build` | Generates `dist/` with all HTML, CSS, JS, and vendor Firebase ESM files | Built 10 HTML pages and assets cleanly (`exit 0`) | PASS | Verified `FIREBASE_ENV_POPULATED=true` |
| `dist/` HTTP probe (`127.0.0.1:5180`) | HTTP `200` for all 10 HTML pages, 4 CSS files, `app.js`, `env-config.js`, and 3 Firebase ESM bundles | All 19 URLs returned `200` | PASS | Verified directly on `dist/` |
| Firebase CLI Deployment (`lifelink-blood-network-53c1d`) | Rules compile, indexes deploy, and 47 `dist/` files publish to Hosting | `Deploy complete!` — `https://lifelink-blood-network-53c1d.web.app` | PASS | Rules, indexes & Hosting live |
| Live Hosting Route Probe (`https://lifelink-blood-network-53c1d.web.app`) | Clean URLs (`/`, `/login`, `/register`, `/find-donors`, `/create-request`, all 4 dashboards), assets return `200`, unknown route returns `404` | All 13 valid routes returned `200`; `/non-existent-check` returned `404` | PASS | Verified live via HTTPS |

---

## 3. Live Firebase E2E & Browser Verification (`TC-01` – `TC-16`)

Live Firebase Auth + Cloud Firestore end-to-end verification was executed against `lifelink-blood-network-53c1d` on December 17, 2026 (`npm test`: 24/24 passing; temporary QA Auth accounts deleted after verification). Automated Chrome DevTools browser checks could not connect (`DevToolsActivePort` missing).

| ID | Test Scenario | Expected Result | Actual Result (Observed) | Status |
| --- | --- | --- | --- | --- |
| TC-01 | Valid user registration | Account created; user signed in | Requester, Donor & Volunteer accounts created in Firebase Auth; `users/{uid}` profiles saved in Firestore | PASS (Firebase E2E) |
| TC-02 | Invalid/incomplete registration | Validation error displayed | `validateEmail` & `validatePassword` rejected blank email and weak passwords in `npm test`; browser DOM click not executed | PASS (Unit) / NOT EXECUTED (Browser) |
| TC-03 | Valid login | Session established; dashboard shown | `signInWithEmailAndPassword` returned matching UID and `users/{uid}.role` resolved (`requester`) | PASS (Firebase E2E) |
| TC-04 | Invalid login | Authentication error message shown | Wrong password rejected by Firebase Auth with `auth/invalid-credential` | PASS (Firebase E2E) |
| TC-05 | User logout | Session cleared; redirected to login | `signOut(auth)` cleared session (`auth.currentUser === null`); browser redirect not executed | PASS (Auth SDK) |
| TC-06 | Donor profile creation | Profile saved to Cloud Firestore | `donorProfiles/{uid}` created (`bloodGroup: 'O+'`, no `phoneNumber` field exposed) | PASS (Firebase E2E) |
| TC-07 | Update donor availability | Updated status persisted in Firestore | Toggled `temporarily_unavailable` -> `available` and verified persisted reads | PASS (Firebase E2E) |
| TC-08 | Create blood request | Request created with Open status | Created `bloodRequests` doc (`status: 'open'`, `bloodGroup: 'O+'`) and read back | PASS (Firebase E2E) |
| TC-09 | Incomplete blood request | Submission blocked with prompt | `validateBloodGroup` & `buildBloodRequestPayload` blocked missing blood group in `npm test`; browser DOM not executed | PASS (Unit) / NOT EXECUTED (Browser) |
| TC-10 | Search donors by blood group | Matching donor records displayed | Query `donorProfiles` (`bloodGroup == 'O+'`) returned 2 records including QA donor | PASS (Firebase E2E) |
| TC-11 | Donor response | Response recorded under request | `donorResponses/{requestId}_{donorId}` recorded (`accepted`), readable by requester (`responseCount: 1`) | PASS (Firebase E2E) |
| TC-12 | Request status update | Updated status visible to user | Transitioned `open` -> `in_progress` -> `fulfilled` and verified persisted state | PASS (Firebase E2E) |
| TC-13 | Volunteer coordination | Coordination view accessible | Volunteer claimed `volunteerTasks/{requestId}_{volId}` (`in_progress`) and updated to `completed` | PASS (Firebase E2E) |
| TC-14 | Administrator access | Moderation view accessible | Verified live with `vishalssollapure@gmail.com` (`admin: true`): loaded KPI cards, Moderation Queue, Registered Users, Blood Requests Overview & Donor Profiles Review; non-admin `adminReports` read rejected with `permission-denied` | PASS |
| TC-15 | Unauthorised DB access | Rejected by Firestore Security Rules | Unauthenticated write/read, non-admin `users` list, and `role: 'admin'` self-escalation all rejected with `permission-denied` | PASS (Firebase E2E) |
| TC-16 | Mobile responsive layout | No horizontal overflow; readable UI | Breakpoints exist in `css/responsive.css`; Chrome remote debugging unavailable | NOT EXECUTED (Browser) |
| EM-01 | Local Firebase Emulator Rules Suite | Automated emulator rule assertions | Java JDK 11+ not installed on machine; rules verified live against Cloud Firestore instead | NOT EXECUTED (Emulator) |

# LifeLink — Complete Engineering Audit Report

**Project:** Community Blood Donor and Emergency Volunteer Network (`LifeLink`)  
**Institution:** Aditya College of Engineering and Technology, Bengaluru  
**Live URL:** https://lifelink-blood-network-53c1d.web.app/  
**Audit Date:** December 16, 2026  
**Audit Scope:** Full source-code inspection, Firebase configuration & Security Rules review, automated test execution (`npm test`), production bundle verification (`dist/`), and live Firebase Hosting HTTP checks.

---

## 1. Executive Summary

LifeLink has a complete, framework-free Vanilla HTML5/CSS3/ES6+ architecture backed by Firebase Authentication, Cloud Firestore, and Firebase Hosting. All 10 HTML pages, modular services, reusable UI components, and Firestore Security Rules exist and are deployed to `lifelink-blood-network-53c1d.web.app`.

However, an honest engineering audit reveals **two important realities**:
1. **Runtime E2E Verification Gap:** Automated Chrome DevTools browser verification failed to attach (`DevToolsActivePort` missing because Chrome remote debugging was disabled), and local Firebase Emulator rules testing could not run because Java JDK 11+ is not installed. Therefore, live multi-user Firestore CRUD flows (registration, login, donor accept/decline, requester status updates, volunteer task completion, and custom-claim admin actions) are **partially verified / not fully verified end-to-end in a browser**, even though their code and rules exist.
2. **Real Code & Security Edge Cases Identified:** Deep line-by-line inspection uncovered **11 concrete defects/hardening gaps** across registration rollback (`register.js`), deactivated-donor visibility (`donorProfiles`), Firestore rule validation on `volunteerTasks` and `bloodRequests` updates, duplicate dropdown options in `volunteer-dashboard.js`, UTC-vs-IST date comparison (`create-request.js`), inconsistent city substring vs equality filtering (`donor-service.js`), and `navbar.js` resize listener accumulation.

---

## 2. Audit Area Summary (15-Point Checklist)

| # | Audit Area | Classification | Key Evidence & Findings |
| --- | --- | --- | --- |
| 1 | UI/UX quality & responsive behaviour | **PARTIALLY WORKING** | Clean healthcare palette & responsive CSS grids in `css/main.css`, `components.css`, `dashboard.css`, `responsive.css`; however, automated mobile/desktop Chrome viewport inspection could not run (`DevToolsActivePort` unavailable), `navbar.js` leaks `resize` listeners on re-render, and response/task history cards display truncated IDs instead of hospital names. |
| 2 | Navigation links & application routes | **WORKING** | All 9 app routes + `404.html` return HTTP `200` on live Hosting (`cleanUrls: true`), and `tests/build-integrity.test.js` verified all internal `/...` links resolve in `dist/`. |
| 3 | Registration, login, logout & password reset | **PARTIALLY WORKING** | Full validation, password visibility toggle, and reset flow implemented in `register.html` & `login.html`; however, if Firestore `createUserProfile` fails after `registerWithEmail`, an orphaned Firebase Auth account remains signed in without a `users/{uid}` doc (`register.js`), and `login.js` redirects profile-less Auth sessions to `/index.html`. |
| 4 | Firebase Authentication integration | **WORKING** (Config & Integration) / **NOT VERIFIED** (Live E2E) | `env-config.js` in `dist/` is populated (`hasApiKey`, `hasAuthDomain`, `projectMatches: lifelink-blood-network-53c1d`, `hasAppId`), and `auth.js` handles error codes cleanly; live Auth sign-up/reset execution in Chrome was not observed during this audit. |
| 5 | Firestore CRUD operations | **PARTIALLY WORKING** | All CRUD services exist (`user-service.js`, `donor-service.js`, `request-service.js`, `volunteer-service.js`, `notification-service.js`, `admin-service.js`). Volunteer profile & blood requests loaded in user's screenshot, and `allow get` (`resource == null`) was patched & deployed after a `Missing or insufficient permissions.` error; remaining write/update flows still need live browser verification. |
| 6 | Donor profile management & donor filtering | **PARTIALLY WORKING** | Payload privacy verified (`buildDonorProfilePayload` omits phone/email). However, `searchDonors` (`donor-service.js:59-88`) behaves inconsistently when filtering by `city` alone (exact Firestore match) vs `bloodGroup` + `city` (substring match), and suspended users remain visible in `donorProfiles`. |
| 7 | Blood request creation & status tracking | **PARTIALLY WORKING** | Create/edit/transition logic and lifecycle state machine verified in `tests/requests.test.js`. Minor defect: `todayIso` uses UTC (`new Date().toISOString().slice(0, 10)`), which lags behind IST between `00:00` and `05:30` IST. Live requester edit/close flow is `NOT VERIFIED`. |
| 8 | Donor response functionality | **PARTIALLY WORKING** | Deterministic `{requestId}_{donorId}` IDs and consented-only `sharedPhone` verified in unit tests. Sibling Accept/Decline buttons are not both disabled during submission (`donor-dashboard.js:205-237`), and live accept/withdraw browser E2E is `NOT VERIFIED`. |
| 9 | Volunteer workflows | **PARTIALLY WORKING** | Screenshot confirmed volunteer profile and open blood requests render. Code audit found duplicate options in the assistance-category `<select>` (`volunteer-dashboard.js:226-234`) and missing `requestId` existence/requester verification in `firestore.rules` for `volunteerTasks` creation. |
| 10 | Admin dashboard & trusted role verification | **PARTIALLY WORKING** | Uses Firebase Auth custom claim (`request.auth.token.admin == true`) via `guards.js` and `scripts/set-admin-claim.mjs`; however, an Auth-only admin without a `users/{uid}` document cannot pass `isActiveUser()` if creating requests/notifications, and live admin console testing is `NOT VERIFIED`. |
| 11 | Firestore Security Rules & database privacy | **PARTIALLY WORKING** | Strong baseline (`users` owner/admin only, no open rules, custom-claim admin, role immutability). Audit found rule hardening gaps on `bloodRequests` update field validation, `volunteerTasks` create integrity, and `donorResponses` status transitions (detailed in `docs/SECURITY_AUDIT.md`). |
| 12 | Form validation & error handling | **WORKING** (Unit Tested) / **NOT VERIFIED** (Live Browser) | 23/23 automated tests pass covering Indian phone format, password strength, blood groups, role blocking, units, dates, urgency, and XSS escaping. |
| 13 | Mobile & desktop responsiveness | **NOT VERIFIED** | Responsive CSS rules exist in `css/responsive.css` (1024px, 820px, 600px breakpoints), but automated Chrome responsive inspection failed to attach (`DevToolsActivePort` missing). |
| 14 | Browser console errors & failed network requests | **NOT VERIFIED** (Live) / **1 Observed Issue** | Automated browser console audit could not run. User's pre-fix screenshot showed one runtime Firestore toast error (`Missing or insufficient permissions.`) on `/volunteer-dashboard.html`, followed by a `firestore.rules` fix deployment that has not yet been re-tested in Chrome. |
| 15 | Firebase Hosting configuration & deployment | **WORKING** | `firebase.json` configures `public: "dist"`, `cleanUrls: true`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`. Live Hosting serves all 10 routes with expected `200`/`404` status codes and security headers. *(No CSP header configured.)* |

---

## 3. Infrastructure & Evidence Snapshot

- **Automated Test Suite (`npm test`):** `23 / 23` passed (`validation.test.js`, `formatters.test.js`, `profiles.test.js`, `requests.test.js`, `security-rules.test.js`, `build-integrity.test.js`).
- **Live Hosting Probe (`https://lifelink-blood-network-53c1d.web.app`):** Verified HTTP `200` on `/`, `/login`, `/register`, `/find-donors`, `/create-request`, `/donor-dashboard`, `/requester-dashboard`, `/volunteer-dashboard`, `/admin-dashboard`, `/404.html`, plus `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`.
- **Deployed `dist/js/firebase/env-config.js` Check:** Confirmed `hasApiKey: true`, `hasAuthDomain: true`, `projectMatches: true` (`lifelink-blood-network-53c1d`), `hasAppId: true`, `useEmulators: false`.
- **Note on Hosting Propagation:** Note that an earlier `firebase deploy --only firestore:rules` updated the rules after the initial Hosting deploy, and `npm run build` was run locally (`dist/`), while the live `dist/` assets on Hosting match the Phase 5 release (zero source changes were made during this audit).

---

## 4. PBL Demonstration Readiness Verdict

**Verdict: CONDITIONALLY READY — Recommended for Demo ONLY After Completing Live Multi-User Walkthrough & P0/P1 Fixes.**

- **Why it is strong:** Genuine vanilla HTML/CSS/JS + Firebase Auth + Cloud Firestore architecture, deployed live on Firebase Hosting, real privacy separation (`users` vs `donorProfiles`), custom-claim admin protection, clean healthcare UI, and thorough documentation.
- **Why it is NOT unconditionally ready yet:**
  1. You have not yet confirmed a **complete end-to-end multi-user browser walkthrough** on the live URL (`Register` → `Create Request` → `Donor Accept` → `Requester View Response & Notification` → `Volunteer Accept & Complete` → `Admin Review`) **after** the `firestore.rules` `allow get` fix.
  2. Fixing the high-priority defects in `docs/BUG_FIX_PLAN.md` (especially partial registration rollback, volunteer task `<select>` duplicate options, and `firestore.rules` hardening for `volunteerTasks` / `bloodRequests`) will make the live evaluation resilient against examiner edge-case testing.

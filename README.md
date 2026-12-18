# LifeLink — Community Blood Donor and Emergency Volunteer Network

**Official Academic Project Title:** Community Blood Donor and Emergency Volunteer Network  
**Product Brand:** LifeLink  
**Institution:** Aditya College of Engineering and Technology, Bengaluru  
**Project Type:** College Engineering Problem-Based Learning (PBL) Project  
**Development Window:** December 11, 2026 – January 7, 2027  

> **Important Medical Notice:** LifeLink is a coordination platform for discovering potential blood donors and organising community assistance. It is not a blood bank, hospital, medical authority, or emergency service. Donor suitability and transfusion decisions must be confirmed by qualified medical professionals. For urgent medical needs, contact a hospital or emergency service (`112` / `108`) directly.

---

## 1. Project Overview

**LifeLink** is a responsive, serverless web application built with Vanilla HTML5, CSS3, ES6+ JavaScript, Firebase Authentication, Cloud Firestore, and Firebase Hosting. It connects blood donors, people requesting blood, emergency volunteers, and verified administrators through role-protected dashboards and privacy-preserving donor discovery.

## 2. Problem Statement

During urgent hospital blood requirements, families often rely on fragmented WhatsApp forwards and unverified phone lists, leading to duplicated outreach, privacy exposure of personal mobile numbers, and poor visibility into whether requests have already been fulfilled. Community volunteers also lack a structured way to track non-medical coordination tasks.

## 3. Objectives

- Provide structured blood request submission with blood group, hospital, city, approximate locality, units, required date, and urgency.
- Enable privacy-first donor discovery filtered by blood group, city, approximate locality, and availability without publicly exposing phone numbers or home addresses.
- Allow donors to control their availability status, respond to active requests (with optional consented phone sharing), and prevent duplicate responses.
- Coordinate non-medical emergency volunteer support (`donor_coordination`, `hospital_coordination`, `community_support`, `request_follow_up`).
- Enforce role-based access control and data validation via Cloud Firestore Security Rules and Firebase Auth custom claims.

## 4. Features

### Implemented Features
- **Public Landing Page ([index.html](index.html)):** Product overview, workflow, donor & volunteer benefits, safety/privacy commitments, FAQ, medical disclaimer, and academic project credits.
- **Authentication ([register.html](register.html), [login.html](login.html)):** Email/password registration and login, password visibility toggles, password reset emails, Indian 10-digit mobile validation, explicit consent capture, disabled-account rejection, and role-based dashboard redirects. Self-registration as `admin` is blocked.
- **Donor Discovery ([find-donors.html](find-donors.html)):** Authenticated search across the 8 standard blood groups (`A+` through `O-`), city, approximate locality, and availability, displaying only permitted non-sensitive donor card metadata.
- **Blood Request Management ([create-request.html](create-request.html), [requester-dashboard.html](requester-dashboard.html)):** Create requests, edit active request details, transition status (`open` → `in_progress` → `fulfilled` / `cancelled`), view potential donor matches, and inspect donor responses (including consented phone numbers).
- **Donor Coordination ([donor-dashboard.html](donor-dashboard.html)):** Profile completion tracking, availability switcher (`Available`, `Temporarily Unavailable`, `Not Currently Donating`), matching/all open blood requests feed, duplicate-safe Accept/Decline (`{requestId}_{donorId}`), response withdrawal, and request reporting.
- **Emergency Volunteer Workflow ([volunteer-dashboard.html](volunteer-dashboard.html)):** Assistance category selection, availability updates, claiming/declining non-medical assistance tasks on active requests, status updates (`assigned` → `in_progress` → `completed` / `declined`), and participation history.
- **In-App Notifications:** Real-time Firestore notification records delivered on donor responses and volunteer task acceptance with unread badges and mark-read actions.
- **Administrator Console ([admin-dashboard.html](admin-dashboard.html)):** Protected by Firebase Auth custom claims (`admin: true`), featuring 6 live overview KPIs, user search & activation/suspension, report moderation (`adminReports`), blood request moderation, and donor profile review.

### Planned Future Enhancements
- Firebase Cloud Messaging (FCM) push notifications.
- Automated server-side notification fan-out via Cloud Functions.
- Geolocation radius search using geohashes.
- Verified hospital/blood-bank partner onboarding portal.
- Progressive Web App (PWA) offline support.

## 5. Technology Stack

- **Frontend:** HTML5, CSS3 (Flexbox & Grid, custom healthcare design system), Vanilla ES6+ JavaScript Modules.
- **Backend-as-a-Service:** Firebase Authentication (Email/Password + Custom Claims), Cloud Firestore, Firebase Hosting.
- **Tooling:** Node.js `v26.13.1`, pure-Node build & dev scripts (`scripts/build.mjs`, `scripts/dev-server.mjs`), Node built-in test runner (`node --test`), `firebase-tools` CLI (for deployment).
- **Explicitly Excluded:** React, Next.js, Angular, Vue, Express/Node API servers, MongoDB, Supabase, Python backends, and localStorage persistence substitutes.

*(Note: Vite was evaluated in Phase 1 and replaced by `scripts/build.mjs` / `scripts/dev-server.mjs` because Windows Application Control on the development workstation blocked Rollup's unsigned native `.node` binary.)*

## 6. System Architecture

See [docs/architecture.md](docs/architecture.md) for the full architecture diagram and module boundaries.

## 7. Application Modules

- `js/firebase/` — `.env`-driven Firebase initialization, Auth wrapper, Firestore wrapper.
- `js/utils/` — Input validation (`validation.js`), formatters/escaping (`formatters.js`), route guards (`guards.js`), shared payload builders (`payloads.js`).
- `js/components/` — Reusable navbar, footer/disclaimer, inline SVG icons, toast notifications, confirmation modal, notifications feed panel.
- `js/services/` — Domain CRUD modules (`user-service.js`, `donor-service.js`, `request-service.js`, `volunteer-service.js`, `notification-service.js`, `admin-service.js`).
- `js/pages/` — Page controllers for all 9 functional pages.
- `scripts/` — Static build (`build.mjs`), local dev server (`dev-server.mjs`), and privileged out-of-band admin provisioning (`set-admin-claim.mjs`).

## 8. Firestore Database Design

Full collection and field specifications are documented in [docs/database-schema.md](docs/database-schema.md):
- `users/{userId}` (private owner/admin account details)
- `donorProfiles/{userId}` (non-sensitive discovery metadata)
- `bloodRequests/{requestId}`
- `donorResponses/{requestId}_{donorId}` (deterministic ID prevents duplicates)
- `volunteerProfiles/{userId}`
- `volunteerTasks/{requestId}_{volunteerId}`
- `notifications/{notificationId}`
- `adminReports/{reportId}`

## 9. Security Implementation

See [docs/security.md](docs/security.md) and [firestore.rules](firestore.rules):
- All protected collections require Firebase Authentication (`isSignedIn()` / `isActiveUser()`).
- Personal phone numbers and emails reside strictly in `users/{userId}` (owner + admin only).
- Users cannot escalate `role` or modify `isActive`.
- Administrative privileges require Firebase Auth custom claim `request.auth.token.admin == true`, provisioned out-of-band via [scripts/set-admin-claim.mjs](scripts/set-admin-claim.mjs).

## 10. Installation Instructions

```powershell
git clone <repository-url>
cd "Community Blood Donor & Emerency Volunteer Network"
npm install
```

## 11. Firebase Configuration Instructions

Follow [docs/firebase-setup.md](docs/firebase-setup.md):
1. Create a Firebase project, enable **Authentication (Email/Password)**, and create **Cloud Firestore** (`asia-south1` / `asia-south2`).
2. Copy `.env.example` to `.env` and fill in your Firebase Web App keys (`VITE_FIREBASE_API_KEY`, etc.).
3. Publish [firestore.rules](firestore.rules) and [firestore.indexes.json](firestore.indexes.json) via Firebase Console or CLI.

## 12. Local Development Instructions

```powershell
npm test        # Run automated unit, security-invariant, and build-integrity tests
npm run build   # Generate dist/ from .env and node_modules/firebase
npm run dev     # Start local dev server at http://127.0.0.1:5173
```

To grant admin privileges to a test account locally:
```powershell
npm install --no-save firebase-admin
node scripts/set-admin-claim.mjs --email admin@example.com --key ./serviceAccountKey.json
```
*(Delete `serviceAccountKey.json` afterwards and never commit it.)*

## 13. Deployment Instructions

```powershell
npm install -g firebase-tools
firebase login
firebase use --add
npm run build
firebase deploy --only firestore:rules,firestore:indexes,hosting
```

## 14. Testing Details

See [docs/testing-report.md](docs/testing-report.md) for executed automated tests, browser checks, and manual verification cases.

## 15. Limitations

- **Coordination Only:** Does not verify medical eligibility, blood compatibility, or hospital stock.
- **No Cloud Functions:** Notification creation is performed client-side by the acting authenticated user under Firestore rules rather than a backend trigger.
- **Local Emulator Suite:** Local Firestore Rules Emulator execution requires Java JDK 11+ and `firebase-tools`, which were not installed on the development machine.

## 16. Team Contributions

1. **Vishal S Sollapure** — Frontend architecture, responsive CSS design system, reusable UI components, overall integration.
2. **Vinay M Toragal** — Firebase Authentication, user/donor profile workflows, route guards.
3. **Akash M Hosatti** — Blood request lifecycle, donor discovery filtering, volunteer task workflows.
4. **Dharshan S** — Automated tests, Firestore Security Rules, deployment setup, and project documentation.

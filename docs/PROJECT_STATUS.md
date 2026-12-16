# LifeLink — Project Status Tracker

**Official Project Title:** Community Blood Donor and Emergency Volunteer Network  
**Product Brand:** LifeLink  
**Institution:** Aditya College of Engineering and Technology, Bengaluru  
**Schedule Window:** December 11, 2026 – January 7, 2027  

> **Status Legend:** `NOT STARTED` | `IN PROGRESS` | `IMPLEMENTED` | `TESTED` | `BLOCKED`

---

## Phase Overview

| Phase | Target Window | Status | Notes |
| --- | --- | --- | --- |
| Phase 1 — Foundation | Dec 11 – Dec 13 | TESTED | Project structure, pure-Node static build + Firebase ESM bundling, design system, core JS utilities, landing page, docs |
| Phase 2 — Authentication & Profiles | Dec 14 – Dec 18 | IMPLEMENTED | Registration, login, password reset, route guards, user/donor/volunteer services & profile editors; unit & route tests pass (live Firebase browser E2E pending Phase 5/live verification) |
| Phase 3 — Blood Requests & Donor Discovery | Dec 19 – Dec 24 | NOT STARTED | Create/manage blood requests, donor filtering, donor accept/decline responses |
| Phase 4 — Volunteer & Admin Features | Dec 25 – Dec 30 | NOT STARTED | Volunteer tasks, in-app notifications, admin dashboard, custom-claim admin setup |
| Phase 5 — Testing & Final Deployment | Dec 31 – Jan 7 | NOT STARTED | Functional/responsive/rules testing, bug fixes, Firebase Hosting deploy, final report |

---

## Feature Completion Matrix

### Phase 1 — Foundation
| Item | State | Notes |
| --- | --- | --- |
| Workspace inspection & tool check | TESTED | Node v26.13.1, npm 11.20.0, Git 2.56.0 available; Firebase CLI & Java not installed globally |
| Project directory & pure-Node build/dev tooling | TESTED | `package.json`, `scripts/build.mjs`, `scripts/dev-server.mjs`, `.gitignore`, `.env.example` |
| Firebase Hosting & Firestore config files | IMPLEMENTED | `firebase.json`, `firestore.rules`, `firestore.indexes.json` |
| Architecture, Schema, Security & Setup Docs | IMPLEMENTED | `docs/architecture.md`, `docs/database-schema.md`, `docs/security.md`, `docs/firebase-setup.md` |
| CSS Design System & Responsive Layout | IMPLEMENTED | `css/main.css`, `css/components.css`, `css/dashboard.css`, `css/responsive.css` |
| Core Firebase, Guard & Validation Modules | TESTED | `js/firebase/*`, `js/utils/*`, `js/components/*` |
| Public Landing Page (`index.html`) & Route Shells | TESTED | Built into `dist/` and verified via HTTP 200 |

### Phase 2 — Authentication & Profiles
| Item | State | Notes |
| --- | --- | --- |
| User, Donor & Volunteer Services (`js/services/*`, `js/utils/payloads.js`) | TESTED | Unit tests verify normalization, privacy omission of phone/email on donor discovery payloads, and non-admin role enforcement |
| Registration (`register.html`, `js/pages/register.js`) | IMPLEMENTED | Full validation, password visibility toggle, role-specific donor/volunteer profile creation, consent check |
| Login & Password Reset (`login.html`, `js/pages/login.js`) | IMPLEMENTED | Email/password sign-in, password visibility toggle, password reset panel, disabled-account check, role redirect |
| Route Guards & Role Navigation (`js/utils/guards.js`, `js/components/navbar.js`) | IMPLEMENTED | Redirects unauthenticated or wrong-role users to their dashboard or login |
| Donor Profile & Availability Editor (`donor-dashboard.html`) | IMPLEMENTED | Quick availability toggle + profile editor synced to `users` and `donorProfiles` |
| Volunteer & Requester Profile Editors (`volunteer-dashboard.html`, `requester-dashboard.html`) | IMPLEMENTED | Assistance category checkboxes, availability status, and contact profile management |

### Phase 3 — Blood Requests & Donor Discovery
| Item | State | Notes |
| --- | --- | --- |
| Find Donors (`find-donors.html`) | NOT STARTED | — |
| Create Blood Request (`create-request.html`) | NOT STARTED | — |
| Requester Dashboard (`requester-dashboard.html`) | NOT STARTED | — |
| Donor Dashboard & Responses (`donor-dashboard.html`) | NOT STARTED | — |

### Phase 4 — Volunteer & Admin Features
| Item | State | Notes |
| --- | --- | --- |
| Volunteer Dashboard (`volunteer-dashboard.html`) | NOT STARTED | — |
| In-App Notifications | NOT STARTED | — |
| Admin Dashboard (`admin-dashboard.html`) | NOT STARTED | Requires Firebase Admin custom-claim setup script |
| Firestore Rules Hardening & Verification | NOT STARTED | — |

### Phase 5 — Testing & Deployment
| Item | State | Notes |
| --- | --- | --- |
| Unit & Validation Tests | NOT STARTED | — |
| Responsive & Cross-Browser Verification | NOT STARTED | — |
| Firebase Security Rules Testing | NOT STARTED | — |
| Firebase Hosting Deployment | NOT STARTED | Blocked until `firebase-tools` CLI login/deploy |

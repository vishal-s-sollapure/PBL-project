# System Architecture — LifeLink

## 1. Architectural Overview

LifeLink is built as a **serverless multi-page web application** using **Vanilla HTML5, CSS3, and ES6+ JavaScript** bundled with **Vite**, backed by **Firebase Authentication**, **Cloud Firestore**, and **Firebase Hosting**.

There is no custom Node/Express/Python backend server. All client-to-database communication occurs directly via the Firebase v11 Modular Web SDK and is strictly governed by **Firestore Security Rules** and **Firebase Auth custom claims**.

```
┌──────────────────────────────────────────────────────────┐
│                  Client Browser (SPA/MPA)                │
│  HTML5 Pages + Vanilla CSS3 + ES6+ Modular JavaScript    │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────┐  │
│  │ UI Components│  │ Page Scripts │  │ Utils & Guards │  │
│  └──────┬───────┘  └──────┬───────┘  └───────┬────────┘  │
│         └─────────────────┼──────────────────┘           │
│                    ┌──────▼───────┐                      │
│                    │   Services   │                      │
│                    └──────┬───────┘                      │
└───────────────────────────┼──────────────────────────────┘
                            │ Firebase Modular SDK (HTTPS)
          ┌─────────────────┴─────────────────┐
          ▼                                   ▼
┌───────────────────┐               ┌──────────────────────┐
│ Firebase Auth     │               │ Cloud Firestore      │
│ - Email/Password  │               │ - Security Rules     │
│ - Password Reset  │               │ - Composite Indexes  │
│ - Custom Claims   │               │ - Server Timestamps  │
└───────────────────┘               └──────────────────────┘
```

## 2. Directory Structure & Team Ownership

- `index.html`, `login.html`, `register.html`, `find-donors.html`, `create-request.html`, `donor-dashboard.html`, `requester-dashboard.html`, `volunteer-dashboard.html`, `admin-dashboard.html`, `404.html`: Multi-page entry points.
- `css/`: Design system (`main.css`), reusable components (`components.css`), dashboard layout (`dashboard.css`), and breakpoints (`responsive.css`).
- `js/firebase/`: Firebase initialization, Auth wrapper, and Firestore wrapper.
- `js/utils/`: Input validation (`validation.js`), display formatters (`formatters.js`), and route access guards (`guards.js`).
- `js/components/`: Reusable DOM components (navbar, footer, toast notifications, confirmation modals, SVG icons).
- `js/services/`: Domain-specific Firestore CRUD and query modules (`user-service.js`, `donor-service.js`, `request-service.js`, `volunteer-service.js`, `notification-service.js`, `admin-service.js`).
- `js/pages/`: Page-specific controllers binding DOM events to services.

### Module Ownership (4-Member PBL Team)
1. **Vishal S Sollapure:** Frontend architecture, CSS design system, reusable UI components, integration.
2. **Vinay M Toragal:** Firebase Auth, user profiles, donor profile workflows.
3. **Akash M Hosatti:** Blood request management, donor discovery filters, volunteer workflow.
4. **Dharshan S:** Testing, Firestore Security Rules, Firebase Hosting deployment, documentation.

## 3. Key Architectural Decisions

1. **Multi-Page HTML + Vite:** Each route maps cleanly to a dedicated `.html` file (`cleanUrls: true` in `firebase.json`), keeping initial page payloads small while allowing ES module sharing and `.env`-based Firebase configuration.
2. **Privacy Split Between `users` and `donorProfiles`:** Personal contact details (`phoneNumber`, `email`) reside in `users/{userId}`, readable only by the owner and verified admins. Publicly queryable donor cards read from `donorProfiles/{userId}`, which stores only non-sensitive discovery fields (`displayName`, `bloodGroup`, `city`, `locality`, `availability`).
3. **Trusted Admin Claims:** Admin access relies on Firebase Auth custom claims (`request.auth.token.admin == true`), provisioned via a separate privileged Admin SDK script outside the frontend repository/runtime.

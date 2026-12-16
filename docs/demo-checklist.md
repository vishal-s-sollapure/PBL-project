# LifeLink — Final Demonstration Checklist

Use this checklist before and during the college PBL evaluation.

## 1. Pre-Demo Preparation
- [ ] Verify `.env` contains valid Firebase Web App credentials for your demo project.
- [ ] Confirm `firestore.rules` and `firestore.indexes.json` are published in Firebase Console.
- [ ] Run `npm test` (confirm all automated checks pass).
- [ ] Run `npm run build` and deploy with `firebase deploy` (or run `npm run dev` locally at `http://127.0.0.1:5173`).
- [ ] Prepare 3 demo accounts in advance (clearly labeled test accounts):
  - **Requester** account (`role: requester`)
  - **Donor** account (`role: donor`, e.g., `O+`, `Bengaluru`)
  - **Volunteer** account (`role: volunteer`, `Bengaluru`)
  - *(Optional)* **Admin** account promoted via `scripts/set-admin-claim.mjs`

## 2. Live Walkthrough Sequence
1. **Landing Page (`/`):**
   - Highlight branding, medical disclaimer, privacy section, and clear statement that LifeLink coordinates potential donors without guaranteeing availability.
   - Resize browser to mobile width to demonstrate responsive navigation and stacked layout.
2. **Registration & Validation (`/register.html`):**
   - Show Indian mobile validation (`6–9` prefix, 10 digits) and role-specific donor/volunteer fields.
   - Point out that `admin` is not selectable during self-registration.
3. **Donor Discovery (`/find-donors.html`):**
   - Sign in and filter donors by blood group (`O+`), city, locality, and availability.
   - Point out that donor phone numbers and exact home addresses are hidden.
4. **Create Blood Request (`/create-request.html` → `/requester-dashboard.html`):**
   - Submit a blood request as the Requester account and show it appearing immediately in Active Requests.
5. **Donor Response & Notification (`/donor-dashboard.html`):**
   - Sign in as the Donor account, view the matching request, accept with optional phone sharing consent, and show duplicate response prevention.
   - Switch back to Requester Dashboard to show the donor response and in-app notification.
6. **Volunteer Coordination (`/volunteer-dashboard.html`):**
   - Sign in as the Volunteer account, accept a non-medical coordination task (`donor_coordination` / `hospital_coordination`), and update status to `Completed`.
7. **Admin Console (`/admin-dashboard.html`):**
   - Attempt to visit `/admin-dashboard.html` as a non-admin user → confirm automatic redirect away.
   - Sign in as the custom-claim Admin user → demonstrate KPI overview, user search, report moderation, and request moderation.
8. **Firebase Console Verification:**
   - Show live documents in `users`, `donorProfiles`, `bloodRequests`, `donorResponses`, `volunteerTasks`, and `notifications`, plus published `firestore.rules`.

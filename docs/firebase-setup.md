# Firebase Setup Guide — LifeLink

Follow these steps to connect your Firebase project to LifeLink.

## 1. Create a Firebase Project
1. Go to [https://console.firebase.google.com/](https://console.firebase.google.com/).
2. Click **Add project** and name it (e.g., `lifelink-blood-network`).
3. Disable Google Analytics if not required, or keep default, and click **Create project**.

## 2. Enable Firebase Authentication
1. In the left sidebar, open **Build -> Authentication**.
2. Click **Get started**.
3. Under **Sign-in method**, enable **Email/Password** (leave Email link disabled unless needed).
4. Under **Settings -> Authorized domains**, confirm `localhost` is listed (default) and add your custom domain if applicable.

## 3. Create Cloud Firestore Database
1. Open **Build -> Firestore Database**.
2. Click **Create database**.
3. Choose a nearby region (for India: **`asia-south1` (Mumbai)** or **`asia-south2` (Delhi)**).
4. Start in **Production mode** (we deploy explicit rules from `firestore.rules`).

## 4. Register Web App & Configure `.env`
1. Open **Project Settings** (gear icon) -> **General** -> **Your apps** -> click the Web icon (`</>`).
2. Register the app (e.g., `lifelink-web`). You do not need to check Hosting setup here if using CLI later.
3. Copy the `firebaseConfig` values.
4. In the project root, copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
5. Paste your Firebase config values into `.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, etc.). Never commit `.env` to Git.

## 5. Install Firebase CLI (for Deployment & Rules)
```powershell
npm install -g firebase-tools
firebase login
firebase use --add
```
Select your Firebase project and give it the alias `default`.

## 6. Deploy Rules, Indexes & Hosting (Phase 5)
```powershell
npm run build
firebase deploy --only firestore:rules,firestore:indexes,hosting
```

> **Note on Local Emulators:** Running `firebase emulators:start` requires **Java JDK 11+** installed on your machine. Without Java, you can still test directly against a dedicated development Firebase project.

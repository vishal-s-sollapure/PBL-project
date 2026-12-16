/**
 * Privileged Out-of-Band Admin Custom-Claim Provisioning Script
 *
 * SECURITY:
 * - Run ONLY locally from a trusted workstation. Never deploy or bundle into `dist/`.
 * - Never commit service account JSON keys to Git.
 *
 * Usage:
 *   npm install --no-save firebase-admin
 *   node scripts/set-admin-claim.mjs --uid <USER_UID> --key ./serviceAccountKey.json
 */
import fs from 'node:fs';
import path from 'node:path';

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : '';
}

const uid = getArg('--uid');
const email = getArg('--email');
const keyPath = getArg('--key') || process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
const revoke = process.argv.includes('--revoke');

if ((!uid && !email) || !keyPath) {
  console.error(
    'Usage: node scripts/set-admin-claim.mjs (--uid <UID> | --email <EMAIL>) --key <path-to-serviceAccount.json> [--revoke]'
  );
  process.exit(1);
}

const resolvedKey = path.resolve(keyPath);
if (!fs.existsSync(resolvedKey)) {
  console.error(`Service account key file not found: ${resolvedKey}`);
  process.exit(1);
}

let adminAppModule;
let adminAuthModule;
try {
  adminAppModule = await import('firebase-admin/app');
  adminAuthModule = await import('firebase-admin/auth');
} catch {
  console.error('firebase-admin is not installed. Run "npm install --no-save firebase-admin" first.');
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(resolvedKey, 'utf8'));
adminAppModule.initializeApp({
  credential: adminAppModule.cert(serviceAccount)
});

const auth = adminAuthModule.getAuth();
const targetUser = uid ? await auth.getUser(uid) : await auth.getUserByEmail(email);

await auth.setCustomUserClaims(targetUser.uid, revoke ? {} : { admin: true });

console.log(
  revoke
    ? `Revoked admin claim for ${targetUser.uid} (${targetUser.email}).`
    : `Granted { admin: true } custom claim to ${targetUser.uid} (${targetUser.email}).`
);
console.log('The user must sign out and sign back in for the updated claim to take effect.');

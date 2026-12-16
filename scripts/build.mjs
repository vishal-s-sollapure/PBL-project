import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const VENDOR_FIREBASE = path.join(ROOT, 'vendor', 'firebase');

/**
 * Parses `.env` if present without external dependencies.
 */
export function loadEnvFile() {
  const envPath = path.join(ROOT, '.env');
  const vars = {};
  if (!fs.existsSync(envPath)) return vars;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

export function generateEnvConfigModule() {
  const fileEnv = loadEnvFile();
  const pick = (k) => process.env[k] || fileEnv[k] || '';
  const config = {
    apiKey: pick('VITE_FIREBASE_API_KEY'),
    authDomain: pick('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: pick('VITE_FIREBASE_PROJECT_ID'),
    storageBucket: pick('VITE_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: pick('VITE_FIREBASE_MESSAGING_SENDER_ID'),
    appId: pick('VITE_FIREBASE_APP_ID'),
    useEmulators: pick('VITE_USE_FIREBASE_EMULATORS') === 'true'
  };

  const outPath = path.join(ROOT, 'js', 'firebase', 'env-config.js');
  const content = `// Auto-generated from .env / environment variables. Do not commit populated credentials.\nexport const ENV_FIREBASE_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
  fs.writeFileSync(outPath, content, 'utf8');
}

export function syncFirebaseVendor() {
  const srcDir = path.join(ROOT, 'node_modules', 'firebase');
  if (!fs.existsSync(srcDir)) {
    throw new Error('node_modules/firebase not found. Run "npm install" first.');
  }

  fs.mkdirSync(VENDOR_FIREBASE, { recursive: true });
  const files = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'];

  for (const file of files) {
    const src = path.join(srcDir, file);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing Firebase ESM bundle: ${src}`);
    }
    let code = fs.readFileSync(src, 'utf8');
    // Rewrite CDN import inside prebuilt firebase ESM bundles to local sibling bundle
    code = code.replace(
      /https:\/\/www\.gstatic\.com\/firebasejs\/[^"']+\/firebase-app\.js/g,
      './firebase-app.js'
    );
    fs.writeFileSync(path.join(VENDOR_FIREBASE, file), code, 'utf8');
  }
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

export function buildDist() {
  generateEnvConfigModule();
  syncFirebaseVendor();

  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  const htmlPages = fs
    .readdirSync(ROOT)
    .filter((name) => name.endsWith('.html'));

  for (const page of htmlPages) {
    fs.copyFileSync(path.join(ROOT, page), path.join(DIST, page));
  }

  for (const dir of ['css', 'js', 'assets', 'vendor']) {
    copyRecursive(path.join(ROOT, dir), path.join(DIST, dir));
  }

  console.log(`Built ${htmlPages.length} HTML pages and static assets into dist/`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildDist();
}

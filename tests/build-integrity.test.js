import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

const EXPECTED_PAGES = [
  'index.html',
  'login.html',
  'register.html',
  'find-donors.html',
  'create-request.html',
  'donor-dashboard.html',
  'requester-dashboard.html',
  'volunteer-dashboard.html',
  'admin-dashboard.html',
  '404.html'
];

test('dist contains all expected HTML pages and excludes private files', () => {
  assert.ok(fs.existsSync(DIST), 'dist/ directory must exist after build');

  for (const page of EXPECTED_PAGES) {
    assert.ok(fs.existsSync(path.join(DIST, page)), `Missing built page: ${page}`);
  }

  assert.equal(fs.existsSync(path.join(DIST, '.env')), false);
  assert.equal(fs.existsSync(path.join(DIST, 'scripts')), false);
  assert.equal(fs.existsSync(path.join(DIST, 'serviceAccountKey.json')), false);
});

test('all internal CSS/JS/page links in dist HTML files resolve to existing files', () => {
  const attrRegex = /(?:href|src)="(\/[^"?#]+)(?:[?#][^"]*)?"/g;

  for (const page of EXPECTED_PAGES) {
    const html = fs.readFileSync(path.join(DIST, page), 'utf8');
    let match;
    while ((match = attrRegex.exec(html)) !== null) {
      const rel = match[1].slice(1);
      const target = path.join(DIST, rel);
      assert.ok(fs.existsSync(target), `Broken asset/link "${match[1]}" referenced in ${page}`);
    }
  }
});

test('no frontend file in dist/js references firebase-admin or hardcoded admin credentials', () => {
  const jsFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) jsFiles.push(full);
    }
  }
  walk(path.join(DIST, 'js'));

  assert.ok(jsFiles.length >= 10);
  for (const file of jsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(content.includes('firebase-admin'), false, `firebase-admin found in ${file}`);
    assert.equal(content.includes('PRIVATE KEY'), false, `Private key found in ${file}`);
  }
});

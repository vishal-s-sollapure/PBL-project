import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildVolunteerTaskPayload, buildAdminReportPayload } from '../js/utils/payloads.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('buildVolunteerTaskPayload validates category and task status', () => {
  const payload = buildVolunteerTaskPayload({
    requestId: 'req-1',
    requesterId: 'u-req',
    volunteerId: 'u-vol',
    taskType: 'hospital_coordination',
    taskStatus: 'in_progress',
    description: 'Assist family with hospital blood bank counter directions'
  });
  assert.equal(payload.taskType, 'hospital_coordination');
  assert.equal(payload.taskStatus, 'in_progress');

  assert.throws(
    () =>
      buildVolunteerTaskPayload({
        requestId: 'req-1',
        requesterId: 'u-req',
        volunteerId: 'u-vol',
        taskType: 'draw_blood',
        taskStatus: 'in_progress'
      }),
    /assistance category/i
  );
});

test('buildAdminReportPayload validates targetType and initializes pending status', () => {
  const report = buildAdminReportPayload({
    reportedBy: 'u-1',
    targetType: 'bloodRequest',
    targetId: 'req-9',
    reason: 'Duplicate spam posting'
  });
  assert.equal(report.status, 'pending');
  assert.equal(report.reviewedBy, null);

  assert.throws(
    () =>
      buildAdminReportPayload({
        reportedBy: 'u-1',
        targetType: 'unknown',
        targetId: 'x',
        reason: 'Test'
      }),
    /target type/i
  );
});

test('firestore.rules enforces strict security invariants', () => {
  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

  // Must never contain open rules
  assert.equal(/allow\s+read\s*,\s*write\s*:\s*if\s+true/i.test(rules), false);

  // Admin must be verified via Firebase custom claim
  assert.ok(rules.includes('request.auth.token.admin == true'));

  // Self-registration must exclude admin role
  assert.ok(rules.includes("role in ['donor', 'requester', 'volunteer']"));

  // Users cannot change their own role or isActive
  assert.ok(rules.includes('request.resource.data.role == resource.data.role'));
  assert.ok(rules.includes('request.resource.data.isActive == resource.data.isActive'));

  // Users collection is readable only by owner or admin
  assert.ok(rules.includes('allow read: if isOwner(userId) || isAdmin();'));

  // Duplicate donor responses prevented via deterministic responseId
  assert.ok(rules.includes("responseId == (request.resource.data.requestId + '_' + request.auth.uid)"));

  // Deterministic getDoc checks must allow resource == null so existence checks don't fail
  assert.ok(rules.includes('resource == null'));

  // Hardened volunteerTasks create & terminal status locks
  assert.ok(rules.includes("taskId == (request.resource.data.requestId + '_' + request.auth.uid)"));
  assert.ok(rules.includes("resource.data.taskStatus in ['assigned', 'in_progress']"));
  assert.ok(rules.includes('request.resource.data.shareContact == false && request.resource.data.sharedPhone == null'));
});

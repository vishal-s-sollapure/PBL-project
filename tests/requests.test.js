import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBloodRequestPayload,
  validateRequestStatusTransition,
  buildDonorResponsePayload
} from '../js/utils/payloads.js';

test('buildBloodRequestPayload validates units, date, consent, and normalizes location', () => {
  const payload = buildBloodRequestPayload({
    requesterId: 'req-user-1',
    requesterName: 'Ramesh Sharma',
    bloodGroup: 'B+',
    hospitalName: 'Baptist Hospital',
    city: '  Bengaluru ',
    locality: ' Hebbal ',
    unitsRequested: 2,
    requiredDate: '2026-12-20',
    urgency: 'urgent',
    notes: 'Platelet support',
    contactMethod: 'in_app',
    contactConsent: true,
    todayIso: '2026-12-16'
  });

  assert.equal(payload.status, 'open');
  assert.equal(payload.cityNormalized, 'bengaluru');
  assert.equal(payload.unitsRequested, 2);

  assert.throws(
    () =>
      buildBloodRequestPayload({
        requesterId: 'req-user-1',
        requesterName: 'Ramesh',
        bloodGroup: 'B+',
        hospitalName: 'Baptist Hospital',
        city: 'Bengaluru',
        locality: 'Hebbal',
        unitsRequested: 0,
        requiredDate: '2026-12-20',
        urgency: 'urgent',
        contactMethod: 'in_app',
        contactConsent: true,
        todayIso: '2026-12-16'
      }),
    /between 1 and 10/i
  );

  assert.throws(
    () =>
      buildBloodRequestPayload({
        requesterId: 'req-user-1',
        requesterName: 'Ramesh',
        bloodGroup: 'B+',
        hospitalName: 'Baptist Hospital',
        city: 'Bengaluru',
        locality: 'Hebbal',
        unitsRequested: 1,
        requiredDate: '2026-12-15',
        urgency: 'normal',
        contactMethod: 'in_app',
        contactConsent: true,
        todayIso: '2026-12-16'
      }),
    /past/i
  );
});

test('validateRequestStatusTransition enforces valid request lifecycle', () => {
  assert.equal(validateRequestStatusTransition('open', 'in_progress'), null);
  assert.equal(validateRequestStatusTransition('open', 'fulfilled'), null);
  assert.equal(validateRequestStatusTransition('in_progress', 'cancelled'), null);
  assert.notEqual(validateRequestStatusTransition('fulfilled', 'open'), null);
  assert.notEqual(validateRequestStatusTransition('cancelled', 'in_progress'), null);
});

test('buildDonorResponsePayload blocks self-response and protects phone unless consented', () => {
  assert.throws(
    () =>
      buildDonorResponsePayload({
        requestId: 'r1',
        donorId: 'u1',
        requesterId: 'u1',
        responseStatus: 'accepted'
      }),
    /own blood request/i
  );

  const withoutConsent = buildDonorResponsePayload({
    requestId: 'r1',
    donorId: 'donor-1',
    donorName: 'Asha',
    donorCity: 'Bengaluru',
    donorLocality: 'Yelahanka',
    requesterId: 'req-1',
    responseStatus: 'accepted',
    shareContact: false,
    donorPhone: '9876543210'
  });
  assert.equal(withoutConsent.shareContact, false);
  assert.equal(withoutConsent.sharedPhone, null);

  const withConsent = buildDonorResponsePayload({
    requestId: 'r1',
    donorId: 'donor-1',
    donorName: 'Asha',
    donorCity: 'Bengaluru',
    donorLocality: 'Yelahanka',
    requesterId: 'req-1',
    responseStatus: 'accepted',
    shareContact: true,
    donorPhone: '+91 9876543210'
  });
  assert.equal(withConsent.shareContact, true);
  assert.equal(withConsent.sharedPhone, '9876543210');
});

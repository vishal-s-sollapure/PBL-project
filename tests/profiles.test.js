import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUserProfilePayload,
  buildDonorProfilePayload,
  buildVolunteerProfilePayload
} from '../js/utils/payloads.js';

test('buildUserProfilePayload normalizes phone/email and enforces non-admin role', () => {
  const payload = buildUserProfilePayload({
    uid: 'user-1',
    fullName: '  Asha Kulkarni ',
    email: 'ASHA@Example.COM ',
    phoneNumber: '+91 98765 43210',
    role: 'donor',
    city: 'Bengaluru',
    locality: 'Yelahanka',
    contactConsent: true
  });

  assert.equal(payload.email, 'asha@example.com');
  assert.equal(payload.phoneNumber, '9876543210');
  assert.equal(payload.isActive, true);
  assert.throws(
    () =>
      buildUserProfilePayload({
        uid: 'u2',
        fullName: 'Test',
        email: 'a@b.com',
        phoneNumber: '9876543210',
        role: 'admin',
        city: 'Bengaluru',
        locality: 'Yelahanka',
        contactConsent: true
      }),
    /valid role/i
  );
  assert.throws(
    () =>
      buildUserProfilePayload({
        uid: 'u3',
        fullName: 'Test',
        email: 'a@b.com',
        phoneNumber: '9876543210',
        role: 'requester',
        city: 'Bengaluru',
        locality: 'Yelahanka',
        contactConsent: false
      }),
    /consent/i
  );
});

test('buildDonorProfilePayload omits phone/email and normalizes location keys', () => {
  const payload = buildDonorProfilePayload({
    userId: 'user-1',
    displayName: 'Asha Kulkarni',
    bloodGroup: 'O+',
    availability: 'available',
    city: '  Bengaluru ',
    locality: ' Yelahanka  New Town ',
    contactConsent: true
  });

  assert.equal(payload.cityNormalized, 'bengaluru');
  assert.equal(payload.localityNormalized, 'yelahanka new town');
  assert.equal('phoneNumber' in payload, false);
  assert.equal('email' in payload, false);
});

test('buildVolunteerProfilePayload filters assistance types and requires at least one', () => {
  const payload = buildVolunteerProfilePayload({
    userId: 'vol-1',
    displayName: 'Dharshan S',
    assistanceTypes: ['donor_coordination', 'invalid_medical_task'],
    city: 'Bengaluru',
    locality: 'Hebbal',
    availability: 'available'
  });

  assert.deepEqual(payload.assistanceTypes, ['donor_coordination']);
  assert.throws(
    () =>
      buildVolunteerProfilePayload({
        userId: 'vol-1',
        displayName: 'Dharshan S',
        assistanceTypes: [],
        city: 'Bengaluru',
        locality: 'Hebbal',
        availability: 'available'
      }),
    /assistance category/i
  );
});

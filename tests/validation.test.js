import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEmail,
  validateIndianPhone,
  normalizeIndianPhone,
  validatePassword,
  validateBloodGroup,
  validateRole,
  validateUnits,
  validateRequiredDate,
  validateUrgency,
  getLocalTodayIso
} from '../js/utils/validation.js';

test('validateEmail accepts valid emails and rejects invalid ones', () => {
  assert.equal(validateEmail('donor@example.com'), null);
  assert.notEqual(validateEmail(''), null);
  assert.notEqual(validateEmail('invalid-email'), null);
});

test('validateIndianPhone validates 10-digit Indian mobile numbers', () => {
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '9876543210');
  assert.equal(validateIndianPhone('9876543210'), null);
  assert.equal(validateIndianPhone('+91-6123456789'), null);
  assert.notEqual(validateIndianPhone('5876543210'), null);
  assert.notEqual(validateIndianPhone('12345'), null);
});

test('validatePassword enforces minimum length and letter+number mix', () => {
  assert.equal(validatePassword('LifeLink123'), null);
  assert.notEqual(validatePassword('short1'), null);
  assert.notEqual(validatePassword('onlyletters'), null);
  assert.notEqual(validatePassword('123456789'), null);
});

test('validateBloodGroup allows only the 8 standard groups', () => {
  for (const bg of ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']) {
    assert.equal(validateBloodGroup(bg), null);
  }
  assert.notEqual(validateBloodGroup('X+'), null);
});

test('validateRole rejects admin self-registration', () => {
  assert.equal(validateRole('donor'), null);
  assert.equal(validateRole('requester'), null);
  assert.equal(validateRole('volunteer'), null);
  assert.notEqual(validateRole('admin'), null);
});

test('validateUnits enforces integer 1..10', () => {
  assert.equal(validateUnits(1), null);
  assert.equal(validateUnits(10), null);
  assert.notEqual(validateUnits(0), null);
  assert.notEqual(validateUnits(11), null);
  assert.notEqual(validateUnits(2.5), null);
});

test('validateRequiredDate rejects past dates', () => {
  assert.equal(validateRequiredDate('2026-12-20', '2026-12-16'), null);
  assert.equal(validateRequiredDate('2026-12-16', '2026-12-16'), null);
  assert.notEqual(validateRequiredDate('2026-12-15', '2026-12-16'), null);
});

test('validateUrgency validates permitted levels', () => {
  assert.equal(validateUrgency('normal'), null);
  assert.equal(validateUrgency('urgent'), null);
  assert.equal(validateUrgency('critical'), null);
  assert.notEqual(validateUrgency('immediate'), null);
});

test('getLocalTodayIso returns YYYY-MM-DD format in Asia/Kolkata', () => {
  assert.match(getLocalTodayIso(), /^\d{4}-\d{2}-\d{2}$/);
});

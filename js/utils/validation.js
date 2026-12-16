/**
 * Input Validation Utilities for LifeLink (India Context)
 * Pure functions so they can be verified both in browser and Node unit tests.
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const SELF_REGISTER_ROLES = ['donor', 'requester', 'volunteer'];
export const DONOR_AVAILABILITIES = ['available', 'temporarily_unavailable', 'not_donating'];
export const VOLUNTEER_AVAILABILITIES = ['available', 'busy', 'unavailable'];
export const URGENCY_LEVELS = ['normal', 'urgent', 'critical'];
export const REQUEST_STATUSES = ['open', 'in_progress', 'fulfilled', 'cancelled'];
export const VOLUNTEER_TASK_TYPES = [
  'donor_coordination',
  'hospital_coordination',
  'community_support',
  'request_follow_up'
];

export function normalizeText(value) {
  return String(value ?? '').trim();
}

export function normalizeLocationKey(value) {
  return normalizeText(value).toLowerCase().replace(/\s+/g, ' ');
}

export function isRequired(value) {
  return normalizeText(value).length > 0;
}

export function validateEmail(email) {
  const clean = normalizeText(email);
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!clean) return 'Email address is required.';
  if (!re.test(clean)) return 'Please enter a valid email address.';
  return null;
}

/**
 * Validates a 10-digit Indian mobile number (starts with 6, 7, 8, or 9).
 * Strips optional +91 prefix or spaces before validation.
 */
export function normalizeIndianPhone(phone) {
  let clean = String(phone ?? '').replace(/[\s\-()]/g, '');
  if (clean.startsWith('+91')) {
    clean = clean.slice(3);
  } else if (clean.startsWith('91') && clean.length === 12) {
    clean = clean.slice(2);
  } else if (clean.startsWith('0') && clean.length === 11) {
    clean = clean.slice(1);
  }
  return clean;
}

export function validateIndianPhone(phone) {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return 'Mobile number is required.';
  if (!/^[6-9][0-9]{9}$/.test(normalized)) {
    return 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
  }
  return null;
}

export function validatePassword(password) {
  const val = String(password ?? '');
  if (val.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(val) || !/[0-9]/.test(val)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export function validateBloodGroup(bloodGroup) {
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    return 'Please select a valid blood group.';
  }
  return null;
}

export function validateRole(role) {
  if (!SELF_REGISTER_ROLES.includes(role)) {
    return 'Please select a valid role (Donor, Requester, or Volunteer).';
  }
  return null;
}

export function validateUnits(units) {
  const num = Number(units);
  if (!Number.isInteger(num) || num < 1 || num > 10) {
    return 'Units requested must be a whole number between 1 and 10.';
  }
  return null;
}

export function getLocalTodayIso(timeZone = 'Asia/Kolkata') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function validateRequiredDate(dateStr, todayIso = getLocalTodayIso()) {
  const clean = normalizeText(dateStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return 'Please select a valid required date.';
  }
  if (clean < todayIso) {
    return 'Required date cannot be in the past.';
  }
  return null;
}

export function validateUrgency(urgency) {
  if (!URGENCY_LEVELS.includes(urgency)) {
    return 'Please select a valid urgency level.';
  }
  return null;
}

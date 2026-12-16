import {
  DONOR_AVAILABILITIES,
  VOLUNTEER_AVAILABILITIES,
  VOLUNTEER_TASK_TYPES,
  normalizeText,
  normalizeLocationKey,
  normalizeIndianPhone,
  validateEmail,
  validateIndianPhone,
  validateRole,
  validateBloodGroup,
  isRequired
} from './validation.js';

export function buildUserProfilePayload({
  uid,
  fullName,
  email,
  phoneNumber,
  role,
  city,
  locality,
  contactConsent
}) {
  if (!isRequired(uid)) throw new Error('User ID is required.');
  if (!isRequired(fullName)) throw new Error('Full name is required.');

  const emailErr = validateEmail(email);
  if (emailErr) throw new Error(emailErr);

  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) throw new Error(phoneErr);

  const roleErr = validateRole(role);
  if (roleErr) throw new Error(roleErr);

  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Area or locality is required.');
  if (contactConsent !== true) throw new Error('Explicit consent is required.');

  return {
    uid: normalizeText(uid),
    fullName: normalizeText(fullName),
    email: normalizeText(email).toLowerCase(),
    phoneNumber: normalizeIndianPhone(phoneNumber),
    role,
    city: normalizeText(city),
    locality: normalizeText(locality),
    isActive: true,
    contactConsent: true
  };
}

export function buildDonorProfilePayload({
  userId,
  displayName,
  bloodGroup,
  availability = 'available',
  city,
  locality,
  contactConsent = true
}) {
  if (!isRequired(userId)) throw new Error('User ID is required.');
  if (!isRequired(displayName)) throw new Error('Display name is required.');

  const bgErr = validateBloodGroup(bloodGroup);
  if (bgErr) throw new Error(bgErr);

  if (!DONOR_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid donor availability status.');
  }
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Approximate locality is required.');

  const cleanCity = normalizeText(city);
  const cleanLocality = normalizeText(locality);

  return {
    userId: normalizeText(userId),
    displayName: normalizeText(displayName),
    bloodGroup,
    availability,
    city: cleanCity,
    cityNormalized: normalizeLocationKey(cleanCity),
    locality: cleanLocality,
    localityNormalized: normalizeLocationKey(cleanLocality),
    contactConsent: Boolean(contactConsent)
  };
}

export function buildVolunteerProfilePayload({
  userId,
  displayName,
  assistanceTypes = [],
  city,
  locality,
  availability = 'available'
}) {
  if (!isRequired(userId)) throw new Error('User ID is required.');
  if (!isRequired(displayName)) throw new Error('Display name is required.');
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Area or locality is required.');
  if (!VOLUNTEER_AVAILABILITIES.includes(availability)) {
    throw new Error('Invalid volunteer availability status.');
  }

  const validTypes = Array.isArray(assistanceTypes)
    ? assistanceTypes.filter((t) => VOLUNTEER_TASK_TYPES.includes(t))
    : [];

  if (validTypes.length === 0) {
    throw new Error('Select at least one assistance category.');
  }

  const cleanCity = normalizeText(city);
  const cleanLocality = normalizeText(locality);

  return {
    userId: normalizeText(userId),
    displayName: normalizeText(displayName),
    assistanceTypes: validTypes,
    city: cleanCity,
    cityNormalized: normalizeLocationKey(cleanCity),
    locality: cleanLocality,
    localityNormalized: normalizeLocationKey(cleanLocality),
    availability
  };
}

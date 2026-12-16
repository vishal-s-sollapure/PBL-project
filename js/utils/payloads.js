import {
  BLOOD_GROUPS,
  DONOR_AVAILABILITIES,
  VOLUNTEER_AVAILABILITIES,
  VOLUNTEER_TASK_TYPES,
  URGENCY_LEVELS,
  REQUEST_STATUSES,
  normalizeText,
  normalizeLocationKey,
  normalizeIndianPhone,
  validateEmail,
  validateIndianPhone,
  validateRole,
  validateBloodGroup,
  validateUnits,
  validateRequiredDate,
  validateUrgency,
  isRequired
} from './validation.js';

const BLOOD_GROUPS_SET = new Set(BLOOD_GROUPS);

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

export function buildBloodRequestPayload({
  requesterId,
  requesterName,
  bloodGroup,
  hospitalName,
  city,
  locality,
  unitsRequested,
  requiredDate,
  urgency = 'normal',
  notes = '',
  contactMethod = 'in_app',
  contactConsent = false,
  todayIso
}) {
  if (!isRequired(requesterId)) throw new Error('Requester account is required.');
  if (!isRequired(requesterName)) throw new Error('Patient or requester name is required.');

  const bgErr = validateBloodGroup(bloodGroup);
  if (bgErr) throw new Error(bgErr);

  if (!isRequired(hospitalName)) throw new Error('Hospital name is required.');
  if (!isRequired(city)) throw new Error('City is required.');
  if (!isRequired(locality)) throw new Error('Approximate hospital area is required.');

  const unitsNum = Number(unitsRequested);
  const unitsErr = validateUnits(unitsNum);
  if (unitsErr) throw new Error(unitsErr);

  const dateErr = validateRequiredDate(requiredDate, todayIso);
  if (dateErr) throw new Error(dateErr);

  const urgErr = validateUrgency(urgency);
  if (urgErr) throw new Error(urgErr);

  if (!['in_app', 'consented_phone'].includes(contactMethod)) {
    throw new Error('Invalid contact method.');
  }
  if (contactConsent !== true) {
    throw new Error('Consent is required to submit a blood request.');
  }

  const cleanCity = normalizeText(city);
  const cleanLocality = normalizeText(locality);

  return {
    requesterId: normalizeText(requesterId),
    requesterName: normalizeText(requesterName),
    bloodGroup,
    hospitalName: normalizeText(hospitalName),
    city: cleanCity,
    cityNormalized: normalizeLocationKey(cleanCity),
    locality: cleanLocality,
    localityNormalized: normalizeLocationKey(cleanLocality),
    unitsRequested: unitsNum,
    requiredDate: normalizeText(requiredDate),
    urgency,
    notes: normalizeText(notes).slice(0, 500),
    contactMethod,
    contactConsent: true,
    status: 'open',
    closedAt: null
  };
}

const ALLOWED_REQUEST_TRANSITIONS = {
  open: ['in_progress', 'fulfilled', 'cancelled'],
  in_progress: ['fulfilled', 'cancelled'],
  fulfilled: [],
  cancelled: []
};

export function validateRequestStatusTransition(currentStatus, nextStatus) {
  if (!REQUEST_STATUSES.includes(currentStatus) || !REQUEST_STATUSES.includes(nextStatus)) {
    return 'Invalid request status.';
  }
  const allowed = ALLOWED_REQUEST_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    return `Cannot change request status from "${currentStatus}" to "${nextStatus}".`;
  }
  return null;
}

export function buildDonorResponsePayload({
  requestId,
  donorId,
  donorName,
  donorCity,
  donorLocality,
  requesterId,
  hospitalName = '',
  bloodGroup = '',
  responseStatus,
  shareContact = false,
  donorPhone = null,
  note = ''
}) {
  if (!isRequired(requestId) || !isRequired(donorId) || !isRequired(requesterId)) {
    throw new Error('Request, donor, and requester IDs are required.');
  }
  if (donorId === requesterId) {
    throw new Error('You cannot respond as a donor to your own blood request.');
  }
  if (!['accepted', 'declined'].includes(responseStatus)) {
    throw new Error('Response status must be accepted or declined.');
  }

  const willShare = responseStatus === 'accepted' && Boolean(shareContact);

  return {
    requestId: normalizeText(requestId),
    donorId: normalizeText(donorId),
    donorName: normalizeText(donorName || 'Registered Donor'),
    donorCity: normalizeText(donorCity || ''),
    donorLocality: normalizeText(donorLocality || ''),
    requesterId: normalizeText(requesterId),
    hospitalName: normalizeText(hospitalName).slice(0, 160),
    bloodGroup: BLOOD_GROUPS_SET.has(bloodGroup) ? bloodGroup : '',
    responseStatus,
    shareContact: willShare,
    sharedPhone: willShare && donorPhone ? normalizeIndianPhone(donorPhone) : null,
    note: normalizeText(note).slice(0, 300)
  };
}

export function buildVolunteerTaskPayload({
  requestId,
  requesterId,
  volunteerId,
  hospitalName = '',
  bloodGroup = '',
  taskType,
  taskStatus = 'assigned',
  description = ''
}) {
  if (!isRequired(requestId) || !isRequired(requesterId) || !isRequired(volunteerId)) {
    throw new Error('Request ID, requester ID, and volunteer ID are required.');
  }
  if (!VOLUNTEER_TASK_TYPES.includes(taskType)) {
    throw new Error('Invalid volunteer assistance category.');
  }
  if (!['assigned', 'in_progress', 'completed', 'declined'].includes(taskStatus)) {
    throw new Error('Invalid volunteer task status.');
  }

  return {
    requestId: normalizeText(requestId),
    requesterId: normalizeText(requesterId),
    volunteerId: normalizeText(volunteerId),
    hospitalName: normalizeText(hospitalName).slice(0, 160),
    bloodGroup: BLOOD_GROUPS_SET.has(bloodGroup) ? bloodGroup : '',
    taskType,
    taskStatus,
    description: normalizeText(description).slice(0, 400)
  };
}

export function buildAdminReportPayload({ reportedBy, targetType, targetId, reason }) {
  if (!isRequired(reportedBy) || !isRequired(targetId)) {
    throw new Error('Reporter and target ID are required.');
  }
  if (!['bloodRequest', 'donorProfile', 'user'].includes(targetType)) {
    throw new Error('Invalid report target type.');
  }
  if (!isRequired(reason)) {
    throw new Error('Please provide a reason for reporting.');
  }

  return {
    reportedBy: normalizeText(reportedBy),
    targetType,
    targetId: normalizeText(targetId),
    reason: normalizeText(reason).slice(0, 500),
    status: 'pending',
    reviewedBy: null
  };
}


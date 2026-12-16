import { initAppShell } from '../app.js';
import { requireAuthGuard, getDashboardPathForRole } from '../utils/guards.js';
import { createBloodRequest } from '../services/request-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import {
  isRequired,
  getLocalTodayIso,
  validateBloodGroup,
  validateUnits,
  validateRequiredDate,
  validateUrgency
} from '../utils/validation.js';
import { showToast } from '../components/toast.js';
import { escapeHtml } from '../utils/formatters.js';

initAppShell();

let activeSession = null;
let isSubmitting = false;

const form = document.getElementById('create-request-form');
const submitBtn = document.getElementById('request-submit-btn');
const alertBox = document.getElementById('request-alert');
const successBox = document.getElementById('request-success-box');
const successDashLink = document.getElementById('success-dashboard-link');

const todayIso = getLocalTodayIso();
form.requiredDate.min = todayIso;
form.requiredDate.value = todayIso;

// Pre-fill from query params if redirected from Find Donors
const params = new URLSearchParams(window.location.search);
if (params.get('bloodGroup')) form.bloodGroup.value = params.get('bloodGroup');
if (params.get('city')) form.city.value = params.get('city');

requireAuthGuard({
  onAuthorized(session) {
    activeSession = session;
    if (!form.requesterName.value && session.profile?.fullName) {
      form.requesterName.value = session.profile.fullName;
    }
    if (!form.city.value && session.profile?.city) {
      form.city.value = session.profile.city;
    }
    if (!form.locality.value && session.profile?.locality) {
      form.locality.value = session.profile.locality;
    }
  }
});

function clearErrors() {
  alertBox.classList.add('hidden');
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
  });
}

function setFieldError(name, msg) {
  const el = form.querySelector(`[data-error-for="${name}"]`);
  if (el) el.textContent = msg;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isSubmitting || !activeSession?.user) return;
  clearErrors();

  const requesterName = form.requesterName.value;
  const bloodGroup = form.bloodGroup.value;
  const hospitalName = form.hospitalName.value;
  const city = form.city.value;
  const locality = form.locality.value;
  const unitsRequested = form.unitsRequested.value;
  const requiredDate = form.requiredDate.value;
  const urgency = form.urgency.value;
  const contactMethod = form.contactMethod.value;
  const notes = form.notes.value;
  const contactConsent = form.contactConsent.checked;

  let hasError = false;
  if (!isRequired(requesterName)) {
    setFieldError('requesterName', 'Patient or requester name is required.');
    hasError = true;
  }
  const bgErr = validateBloodGroup(bloodGroup);
  if (bgErr) {
    setFieldError('bloodGroup', bgErr);
    hasError = true;
  }
  if (!isRequired(hospitalName)) {
    setFieldError('hospitalName', 'Hospital name is required.');
    hasError = true;
  }
  if (!isRequired(city)) {
    setFieldError('city', 'City is required.');
    hasError = true;
  }
  if (!isRequired(locality)) {
    setFieldError('locality', 'Approximate hospital area is required.');
    hasError = true;
  }
  const unitsErr = validateUnits(Number(unitsRequested));
  if (unitsErr) {
    setFieldError('unitsRequested', unitsErr);
    hasError = true;
  }
  const dateErr = validateRequiredDate(requiredDate, todayIso);
  if (dateErr) {
    setFieldError('requiredDate', dateErr);
    hasError = true;
  }
  const urgErr = validateUrgency(urgency);
  if (urgErr) {
    setFieldError('urgency', urgErr);
    hasError = true;
  }
  if (!contactConsent) {
    setFieldError('contactConsent', 'Please confirm consent to submit the request.');
    hasError = true;
  }
  if (hasError) return;

  isSubmitting = true;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting Request...';

  try {
    await createBloodRequest({
      requesterId: activeSession.user.uid,
      requesterName,
      bloodGroup,
      hospitalName,
      city,
      locality,
      unitsRequested,
      requiredDate,
      urgency,
      notes,
      contactMethod,
      contactConsent,
      todayIso
    });

    showToast('Blood request submitted to Firestore.', 'success');
    const dashUrl = getDashboardPathForRole(activeSession.profile?.role, activeSession.isAdmin);
    if (activeSession.profile?.role === 'requester') {
      window.location.replace(dashUrl);
      return;
    }

    successDashLink.href = dashUrl;
    form.classList.add('hidden');
    successBox.classList.remove('hidden');
  } catch (error) {
    const msg = mapFirestoreError(error);
    alertBox.innerHTML = `<div><strong>Submission Failed:</strong> ${escapeHtml(msg)}</div>`;
    alertBox.classList.remove('hidden');
    showToast(msg, 'error');
    isSubmitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Blood Request';
  }
});

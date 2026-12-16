import { initAppShell } from '../app.js';
import { registerWithEmail, logoutUser, mapAuthError } from '../firebase/auth.js';
import { createUserProfile } from '../services/user-service.js';
import { upsertDonorProfile } from '../services/donor-service.js';
import { upsertVolunteerProfile } from '../services/volunteer-service.js';
import { getDashboardPathForRole } from '../utils/guards.js';
import {
  isRequired,
  validateEmail,
  validatePassword,
  validateIndianPhone,
  validateRole,
  validateBloodGroup
} from '../utils/validation.js';
import { showToast } from '../components/toast.js';
import { icon } from '../components/icons.js';
import { escapeHtml } from '../utils/formatters.js';

let isSubmitting = false;

initAppShell({
  onSession(session) {
    // Redirect already signed-in users who aren't in the middle of registering
    if (session.user && session.profile && !isSubmitting) {
      window.location.replace(getDashboardPathForRole(session.profile.role, session.isAdmin));
    }
  }
});

const form = document.getElementById('register-form');
const roleSelect = document.getElementById('role');
const donorFields = document.getElementById('donor-fields');
const volunteerFields = document.getElementById('volunteer-fields');
const submitBtn = document.getElementById('register-submit-btn');
const alertBox = document.getElementById('register-alert');

// Preselect role from query parameter (?role=donor|requester|volunteer)
const params = new URLSearchParams(window.location.search);
const presetRole = params.get('role');
if (['donor', 'requester', 'volunteer'].includes(presetRole)) {
  roleSelect.value = presetRole;
}

function syncRoleSections() {
  const role = roleSelect.value;
  donorFields.classList.toggle('hidden', role !== 'donor');
  volunteerFields.classList.toggle('hidden', role !== 'volunteer');
}
syncRoleSections();
roleSelect.addEventListener('change', syncRoleSections);

// Password visibility toggles
document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
  const inputId = btn.getAttribute('data-toggle-password');
  const input = document.getElementById(inputId);
  btn.innerHTML = icon('eye', 18);
  btn.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.innerHTML = icon(showing ? 'eye' : 'eyeOff', 18);
  });
});

function clearErrors() {
  alertBox.classList.add('hidden');
  alertBox.innerHTML = '';
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
  });
  form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
    el.removeAttribute('aria-invalid');
  });
}

function setFieldError(fieldName, message) {
  const errEl = form.querySelector(`[data-error-for="${fieldName}"]`);
  const inputEl = form.elements[fieldName];
  if (errEl) errEl.textContent = message;
  if (inputEl && typeof inputEl.setAttribute === 'function') {
    inputEl.setAttribute('aria-invalid', 'true');
  }
}

function showAlert(message) {
  alertBox.innerHTML = `<div><strong>Registration Error:</strong> ${escapeHtml(message)}</div>`;
  alertBox.classList.remove('hidden');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isSubmitting) return;
  clearErrors();

  const fullName = form.fullName.value;
  const email = form.email.value;
  const password = form.password.value;
  const confirmPassword = form.confirmPassword.value;
  const phoneNumber = form.phoneNumber.value;
  const role = form.role.value;
  const city = form.city.value;
  const locality = form.locality.value;
  const contactConsent = form.contactConsent.checked;
  const bloodGroup = form.bloodGroup.value;
  const donorAvailability = form.donorAvailability.value;
  const assistanceTypes = Array.from(
    form.querySelectorAll('input[name="assistanceTypes"]:checked')
  ).map((cb) => cb.value);

  let hasError = false;

  if (!isRequired(fullName)) {
    setFieldError('fullName', 'Full name is required.');
    hasError = true;
  }
  const emailErr = validateEmail(email);
  if (emailErr) {
    setFieldError('email', emailErr);
    hasError = true;
  }
  const passErr = validatePassword(password);
  if (passErr) {
    setFieldError('password', passErr);
    hasError = true;
  }
  if (password !== confirmPassword) {
    setFieldError('confirmPassword', 'Passwords do not match.');
    hasError = true;
  }
  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) {
    setFieldError('phoneNumber', phoneErr);
    hasError = true;
  }
  const roleErr = validateRole(role);
  if (roleErr) {
    setFieldError('role', roleErr);
    hasError = true;
  }
  if (!isRequired(city)) {
    setFieldError('city', 'City is required.');
    hasError = true;
  }
  if (!isRequired(locality)) {
    setFieldError('locality', 'Area or locality is required.');
    hasError = true;
  }
  if (role === 'donor') {
    const bgErr = validateBloodGroup(bloodGroup);
    if (bgErr) {
      setFieldError('bloodGroup', bgErr);
      hasError = true;
    }
  }
  if (role === 'volunteer' && assistanceTypes.length === 0) {
    setFieldError('assistanceTypes', 'Select at least one assistance category.');
    hasError = true;
  }
  if (!contactConsent) {
    setFieldError('contactConsent', 'Please provide consent to continue.');
    hasError = true;
  }

  if (hasError) return;

  isSubmitting = true;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Creating account...';

  let createdUser = null;
  try {
    createdUser = await registerWithEmail(email.trim(), password, fullName.trim());

    await createUserProfile({
      uid: createdUser.uid,
      fullName,
      email,
      phoneNumber,
      role,
      city,
      locality,
      contactConsent
    });

    if (role === 'donor') {
      await upsertDonorProfile(createdUser.uid, {
        displayName: fullName,
        bloodGroup,
        availability: donorAvailability || 'available',
        city,
        locality,
        contactConsent
      });
    } else if (role === 'volunteer') {
      await upsertVolunteerProfile(
        createdUser.uid,
        {
          displayName: fullName,
          assistanceTypes,
          city,
          locality,
          availability: 'available'
        },
        true
      );
    }

    showToast('Account created successfully. Redirecting to your dashboard...', 'success');
    window.location.replace(getDashboardPathForRole(role, false));
  } catch (error) {
    // Roll back newly created Auth account if Firestore profile creation failed to avoid orphaned sessions
    if (createdUser) {
      try {
        await createdUser.delete();
      } catch {
        await logoutUser();
      }
    }
    const message = error?.code?.startsWith('auth/') ? mapAuthError(error) : error.message;
    showAlert(message);
    showToast(message, 'error');
    isSubmitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Create Account';
  }
});

import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import { updateUserProfile } from '../services/user-service.js';
import { isRequired, validateIndianPhone } from '../utils/validation.js';
import { showToast } from '../components/toast.js';

initAppShell();

let currentUser = null;
let currentProfile = null;

const welcomeEl = document.getElementById('requester-welcome');
const form = document.getElementById('requester-profile-form');
const saveBtn = document.getElementById('save-req-profile-btn');

function populateProfile(profile) {
  welcomeEl.textContent = `Welcome, ${profile?.fullName || 'Requester'}`;
  form['req-fullName'].value = profile?.fullName || '';
  form['req-phoneNumber'].value = profile?.phoneNumber || '';
  form['req-city'].value = profile?.city || '';
  form['req-locality'].value = profile?.locality || '';
  form['req-consent'].checked = Boolean(profile?.contactConsent);
}

requireAuthGuard({
  allowedRoles: ['requester'],
  onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;
    populateProfile(currentProfile);
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const fullName = form['req-fullName'].value;
  const phoneNumber = form['req-phoneNumber'].value;
  const city = form['req-city'].value;
  const locality = form['req-locality'].value;
  const contactConsent = form['req-consent'].checked;

  if (!isRequired(fullName) || !isRequired(city) || !isRequired(locality)) {
    showToast('Name, city, and locality are required.', 'error');
    return;
  }
  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) {
    showToast(phoneErr, 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  try {
    const updates = await updateUserProfile(currentUser.uid, {
      fullName,
      phoneNumber,
      city,
      locality,
      contactConsent
    });
    currentProfile = { ...currentProfile, ...updates };
    populateProfile(currentProfile);
    showToast('Profile updated successfully.', 'success');
  } catch (error) {
    showToast(error.message || 'Failed to update profile.', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Profile';
  }
});

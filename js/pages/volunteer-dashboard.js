import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import { getVolunteerProfile, upsertVolunteerProfile } from '../services/volunteer-service.js';
import { updateUserProfile } from '../services/user-service.js';
import {
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  formatTaskTypeLabel,
  escapeHtml
} from '../utils/formatters.js';
import { isRequired, validateIndianPhone } from '../utils/validation.js';
import { showToast } from '../components/toast.js';

initAppShell();

let currentUser = null;
let currentProfile = null;
let currentVolProfile = null;

const welcomeEl = document.getElementById('volunteer-welcome');
const kpiAvailability = document.getElementById('kpi-vol-availability');
const kpiLocation = document.getElementById('kpi-vol-location');
const kpiCategories = document.getElementById('kpi-vol-categories');
const form = document.getElementById('volunteer-profile-form');
const saveBtn = document.getElementById('save-vol-profile-btn');

function renderSummary(userProfile, volProfile) {
  welcomeEl.textContent = `Welcome, ${userProfile?.fullName || 'Volunteer'}`;

  const avail = volProfile?.availability || 'available';
  const city = volProfile?.city || userProfile?.city || '';
  const locality = volProfile?.locality || userProfile?.locality || '';
  const categories = volProfile?.assistanceTypes || [];

  kpiAvailability.innerHTML = `<span class="badge ${getAvailabilityBadgeClass(avail)}">${escapeHtml(
    formatAvailabilityLabel(avail)
  )}</span>`;
  kpiLocation.textContent = city && locality ? `${locality}, ${city}` : city || '—';
  kpiCategories.textContent =
    categories.length > 0 ? categories.map(formatTaskTypeLabel).join(', ') : 'Not selected';

  form['vol-fullName'].value = userProfile?.fullName || '';
  form['vol-phoneNumber'].value = userProfile?.phoneNumber || '';
  form['vol-city'].value = city;
  form['vol-locality'].value = locality;
  form['vol-availability'].value = avail;

  form.querySelectorAll('input[name="volAssistanceTypes"]').forEach((cb) => {
    cb.checked = categories.includes(cb.value);
  });
}

requireAuthGuard({
  allowedRoles: ['volunteer'],
  async onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;

    try {
      currentVolProfile = await getVolunteerProfile(currentUser.uid);
      renderSummary(currentProfile, currentVolProfile);
    } catch (error) {
      showToast(error.message || 'Failed to load volunteer profile.', 'error');
    }
  }
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const fullName = form['vol-fullName'].value;
  const phoneNumber = form['vol-phoneNumber'].value;
  const city = form['vol-city'].value;
  const locality = form['vol-locality'].value;
  const availability = form['vol-availability'].value;
  const assistanceTypes = Array.from(
    form.querySelectorAll('input[name="volAssistanceTypes"]:checked')
  ).map((cb) => cb.value);

  if (!isRequired(fullName) || !isRequired(city) || !isRequired(locality)) {
    showToast('Name, city, and locality are required.', 'error');
    return;
  }
  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) {
    showToast(phoneErr, 'error');
    return;
  }
  if (assistanceTypes.length === 0) {
    showToast('Select at least one assistance category.', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  try {
    const userUpdates = await updateUserProfile(currentUser.uid, {
      fullName,
      phoneNumber,
      city,
      locality,
      contactConsent: Boolean(currentProfile?.contactConsent ?? true)
    });
    const volUpdates = await upsertVolunteerProfile(
      currentUser.uid,
      {
        displayName: fullName,
        assistanceTypes,
        city,
        locality,
        availability
      },
      !currentVolProfile
    );
    currentProfile = { ...currentProfile, ...userUpdates };
    currentVolProfile = { ...currentVolProfile, ...volUpdates };
    renderSummary(currentProfile, currentVolProfile);
    showToast('Volunteer profile updated.', 'success');
  } catch (error) {
    showToast(error.message || 'Unable to save volunteer profile.', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Volunteer Profile';
  }
});

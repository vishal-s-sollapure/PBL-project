import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import { getDonorProfile, upsertDonorProfile, updateDonorAvailability } from '../services/donor-service.js';
import { updateUserProfile } from '../services/user-service.js';
import {
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  escapeHtml
} from '../utils/formatters.js';
import { isRequired, validateIndianPhone, validateBloodGroup } from '../utils/validation.js';
import { showToast } from '../components/toast.js';

initAppShell();

let currentUser = null;
let currentProfile = null;
let currentDonorProfile = null;

const welcomeEl = document.getElementById('donor-welcome');
const kpiBloodGroup = document.getElementById('kpi-blood-group');
const kpiAvailability = document.getElementById('kpi-availability');
const kpiLocation = document.getElementById('kpi-location');
const kpiCompletion = document.getElementById('kpi-completion');

const quickAvailSelect = document.getElementById('quick-availability');
const saveAvailBtn = document.getElementById('save-availability-btn');
const profileForm = document.getElementById('donor-profile-form');
const saveProfileBtn = document.getElementById('save-donor-profile-btn');

function renderSummary(userProfile, donorProfile) {
  const name = userProfile?.fullName || 'Donor';
  welcomeEl.textContent = `Welcome, ${name}`;

  const bg = donorProfile?.bloodGroup || 'Not Set';
  const avail = donorProfile?.availability || 'available';
  const city = donorProfile?.city || userProfile?.city || '';
  const locality = donorProfile?.locality || userProfile?.locality || '';

  kpiBloodGroup.innerHTML = `<span class="badge badge-blood" style="font-size: 1rem;">${escapeHtml(bg)}</span>`;
  kpiAvailability.innerHTML = `<span class="badge ${getAvailabilityBadgeClass(avail)}">${escapeHtml(
    formatAvailabilityLabel(avail)
  )}</span>`;
  kpiLocation.textContent = city && locality ? `${locality}, ${city}` : city || '—';

  const completedChecks = [
    Boolean(userProfile?.fullName),
    Boolean(userProfile?.phoneNumber),
    Boolean(donorProfile?.bloodGroup),
    Boolean(city),
    Boolean(locality)
  ];
  const pct = Math.round((completedChecks.filter(Boolean).length / completedChecks.length) * 100);
  kpiCompletion.textContent = `${pct}% Complete`;

  quickAvailSelect.value = avail;

  // Populate edit form
  profileForm['profile-fullName'].value = userProfile?.fullName || '';
  profileForm['profile-phoneNumber'].value = userProfile?.phoneNumber || '';
  profileForm['profile-bloodGroup'].value = donorProfile?.bloodGroup || 'O+';
  profileForm['profile-city'].value = city;
  profileForm['profile-locality'].value = locality;
  profileForm['profile-consent'].checked = Boolean(userProfile?.contactConsent);
}

requireAuthGuard({
  allowedRoles: ['donor'],
  async onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;

    try {
      currentDonorProfile = await getDonorProfile(currentUser.uid);
      renderSummary(currentProfile, currentDonorProfile);
    } catch (error) {
      showToast(error.message || 'Unable to load donor profile.', 'error');
    }
  }
});

saveAvailBtn.addEventListener('click', async () => {
  if (!currentUser) return;
  saveAvailBtn.disabled = true;
  saveAvailBtn.textContent = 'Saving...';
  try {
    const newAvail = quickAvailSelect.value;
    if (!currentDonorProfile) {
      await upsertDonorProfile(currentUser.uid, {
        displayName: currentProfile?.fullName || 'Donor',
        bloodGroup: profileForm['profile-bloodGroup'].value || 'O+',
        availability: newAvail,
        city: currentProfile?.city || 'Bengaluru',
        locality: currentProfile?.locality || 'Central',
        contactConsent: Boolean(currentProfile?.contactConsent)
      });
      currentDonorProfile = await getDonorProfile(currentUser.uid);
    } else {
      await updateDonorAvailability(currentUser.uid, newAvail);
      currentDonorProfile.availability = newAvail;
    }
    renderSummary(currentProfile, currentDonorProfile);
    showToast('Availability status updated.', 'success');
  } catch (error) {
    showToast(error.message || 'Failed to update availability.', 'error');
  } finally {
    saveAvailBtn.disabled = false;
    saveAvailBtn.textContent = 'Save Availability';
  }
});

profileForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const fullName = profileForm['profile-fullName'].value;
  const phoneNumber = profileForm['profile-phoneNumber'].value;
  const bloodGroup = profileForm['profile-bloodGroup'].value;
  const city = profileForm['profile-city'].value;
  const locality = profileForm['profile-locality'].value;
  const contactConsent = profileForm['profile-consent'].checked;

  if (!isRequired(fullName) || !isRequired(city) || !isRequired(locality)) {
    showToast('Please fill in name, city, and locality.', 'error');
    return;
  }
  const phoneErr = validateIndianPhone(phoneNumber);
  if (phoneErr) {
    showToast(phoneErr, 'error');
    return;
  }
  const bgErr = validateBloodGroup(bloodGroup);
  if (bgErr) {
    showToast(bgErr, 'error');
    return;
  }

  saveProfileBtn.disabled = true;
  saveProfileBtn.textContent = 'Updating...';
  try {
    const userUpdates = await updateUserProfile(currentUser.uid, {
      fullName,
      phoneNumber,
      city,
      locality,
      contactConsent
    });
    const donorUpdates = await upsertDonorProfile(currentUser.uid, {
      displayName: fullName,
      bloodGroup,
      availability: quickAvailSelect.value || 'available',
      city,
      locality,
      contactConsent
    });
    currentProfile = { ...currentProfile, ...userUpdates };
    currentDonorProfile = { ...currentDonorProfile, ...donorUpdates };
    renderSummary(currentProfile, currentDonorProfile);
    showToast('Donor profile updated successfully.', 'success');
  } catch (error) {
    showToast(error.message || 'Failed to update profile.', 'error');
  } finally {
    saveProfileBtn.disabled = false;
    saveProfileBtn.textContent = 'Update Profile';
  }
});

import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import { getDonorProfile, upsertDonorProfile, updateDonorAvailability } from '../services/donor-service.js';
import { updateUserProfile } from '../services/user-service.js';
import {
  listActiveBloodRequests,
  listResponsesByDonor,
  submitDonorResponse,
  withdrawDonorResponse
} from '../services/request-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import {
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  formatDate,
  formatDateTime,
  formatUrgencyLabel,
  getUrgencyBadgeClass,
  maskIndianPhone,
  escapeHtml
} from '../utils/formatters.js';
import { isRequired, validateIndianPhone, validateBloodGroup } from '../utils/validation.js';
import { showToast } from '../components/toast.js';
import { confirmDialog } from '../components/modal.js';
import { renderNotificationsPanel } from '../components/notifications-panel.js';
import { submitReport } from '../services/admin-service.js';
import { icon } from '../components/icons.js';

initAppShell();

let currentUser = null;
let currentProfile = null;
let currentDonorProfile = null;
let activeRequestsCache = [];
let responsesByRequestMap = new Map();

const welcomeEl = document.getElementById('donor-welcome');
const kpiBloodGroup = document.getElementById('kpi-blood-group');
const kpiAvailability = document.getElementById('kpi-availability');
const kpiLocation = document.getElementById('kpi-location');
const kpiCompletion = document.getElementById('kpi-completion');

const quickAvailSelect = document.getElementById('quick-availability');
const saveAvailBtn = document.getElementById('save-availability-btn');
const profileForm = document.getElementById('donor-profile-form');
const saveProfileBtn = document.getElementById('save-donor-profile-btn');

const scopeFilterSelect = document.getElementById('request-scope-filter');
const matchingContainer = document.getElementById('matching-requests-container');
const historyContainer = document.getElementById('response-history-container');
const notifContainer = document.getElementById('donor-notifications-container');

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

  profileForm['profile-fullName'].value = userProfile?.fullName || '';
  profileForm['profile-phoneNumber'].value = userProfile?.phoneNumber || '';
  profileForm['profile-bloodGroup'].value = donorProfile?.bloodGroup || 'O+';
  profileForm['profile-city'].value = city;
  profileForm['profile-locality'].value = locality;
  profileForm['profile-consent'].checked = Boolean(userProfile?.contactConsent);
}

function renderMatchingRequests() {
  const scope = scopeFilterSelect.value;
  const donorBg = currentDonorProfile?.bloodGroup || '';
  const donorCity = (currentDonorProfile?.cityNormalized || currentProfile?.city || '').toLowerCase();

  const candidates = activeRequestsCache.filter((req) => {
    if (req.requesterId === currentUser.uid) return false;
    if (scope === 'matching') {
      const sameBg = donorBg && req.bloodGroup === donorBg;
      const sameCity = donorCity && (req.cityNormalized || '').includes(donorCity);
      return sameBg || sameCity;
    }
    return true;
  });

  if (candidates.length === 0) {
    matchingContainer.innerHTML = `
      <div class="empty-state">
        <p style="margin-bottom: 0;">No active blood requests match this filter right now.</p>
      </div>
    `;
    return;
  }

  const maskedPhone = maskIndianPhone(currentProfile?.phoneNumber || '');
  const defaultShare = Boolean(currentProfile?.contactConsent);

  matchingContainer.innerHTML = candidates
    .map((req) => {
      const existingResp = responsesByRequestMap.get(req.id);
      const isExactGroup = donorBg && req.bloodGroup === donorBg;

      return `
        <article class="card card-compact" data-req-card="${escapeHtml(req.id)}">
          <div class="card-header" style="margin-bottom: 0.5rem;">
            <div>
              <div style="display: flex; flex-wrap: wrap; gap: 0.4rem;">
                <span class="badge badge-blood">${escapeHtml(req.bloodGroup)}</span>
                <span class="badge ${getUrgencyBadgeClass(req.urgency)}">${escapeHtml(
                  formatUrgencyLabel(req.urgency)
                )}</span>
                ${isExactGroup ? '<span class="badge badge-teal">Matches Your Group</span>' : ''}
              </div>
              <h3 class="card-title mt-1">${escapeHtml(req.hospitalName)}</h3>
              <div class="meta-row">
                <span class="meta-item">${icon('mapPin', 14)} ${escapeHtml(req.locality)}, ${escapeHtml(
                  req.city
                )}</span>
                <span class="meta-item">${icon('droplet', 14)} ${escapeHtml(req.unitsRequested)} unit(s)</span>
                <span class="meta-item">${icon('calendar', 14)} Needed by ${escapeHtml(
                  formatDate(req.requiredDate)
                )}</span>
              </div>
            </div>
          </div>

          ${
            req.notes
              ? `<p class="text-secondary" style="font-size: 0.88rem; margin-bottom: 0.75rem;">${escapeHtml(
                  req.notes
                )}</p>`
              : ''
          }

          ${
            existingResp
              ? `
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; padding-top: 0.5rem; border-top: 1px solid var(--color-slate-border);">
                  <span class="text-secondary" style="font-size: 0.86rem;">You already responded to this request.</span>
                  <span class="badge ${
                    existingResp.responseStatus === 'accepted' ? 'badge-success' : 'badge-neutral'
                  }">${escapeHtml(existingResp.responseStatus)}</span>
                </div>
              `
              : `
                <div class="form-grid" style="gap: 0.6rem; padding-top: 0.65rem; border-top: 1px solid var(--color-slate-border);">
                  <label class="checkbox-row" style="font-size: 0.84rem;">
                    <input type="checkbox" data-share-contact ${defaultShare ? 'checked' : ''} />
                    <span>If accepted, share my mobile number (${escapeHtml(maskedPhone)}) with this requester</span>
                  </label>
                  <input type="text" class="form-control" data-response-note maxlength="200" placeholder="Optional coordination note (e.g., Available after 5 PM)" style="min-height: 38px; font-size: 0.86rem;" />
                  <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                    <button type="button" class="btn btn-teal btn-sm" data-respond="accepted">Accept &amp; Coordinate</button>
                    <button type="button" class="btn btn-outline btn-sm" data-respond="declined">Decline</button>
                    <button type="button" class="btn btn-ghost btn-sm" data-report-request>Report</button>
                  </div>
                </div>
              `
          }
        </article>
      `;
    })
    .join('');

  candidates.forEach((req) => {
    const card = matchingContainer.querySelector(`[data-req-card="${req.id}"]`);
    if (!card) return;
    card.querySelector('[data-report-request]')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Report Blood Request',
        message: 'Flag this blood request for administrator moderation review?',
        confirmText: 'Submit Report',
        danger: true
      });
      if (!ok) return;
      try {
        await submitReport({
          reportedBy: currentUser.uid,
          targetType: 'bloodRequest',
          targetId: req.id,
          reason: 'Flagged by donor from dashboard for moderation review.'
        });
        showToast('Report submitted for administrator review.', 'info');
      } catch (error) {
        showToast(error.message || mapFirestoreError(error), 'error');
      }
    });
    const respondBtns = card.querySelectorAll('[data-respond]');
    respondBtns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const status = btn.getAttribute('data-respond');
        const shareContact = Boolean(card.querySelector('[data-share-contact]')?.checked);
        const note = card.querySelector('[data-response-note]')?.value || '';

        respondBtns.forEach((b) => { b.disabled = true; });
        try {
          await submitDonorResponse({
            requestId: req.id,
            donorId: currentUser.uid,
            donorName: currentProfile?.fullName || 'Registered Donor',
            donorCity: currentDonorProfile?.city || currentProfile?.city || '',
            donorLocality: currentDonorProfile?.locality || currentProfile?.locality || '',
            requesterId: req.requesterId,
            hospitalName: req.hospitalName || '',
            bloodGroup: req.bloodGroup || '',
            responseStatus: status,
            shareContact,
            donorPhone: shareContact ? currentProfile?.phoneNumber : null,
            note
          });
          showToast(
            status === 'accepted'
              ? 'Thank you! Your acceptance has been sent to the requester.'
              : 'Request declined.',
            status === 'accepted' ? 'success' : 'info'
          );
          await loadDonorActivity();
        } catch (error) {
          showToast(error.message || mapFirestoreError(error), 'error');
          respondBtns.forEach((b) => { b.disabled = false; });
        }
      });
    });
  });
}

function resolveResponseTitle(resp) {
  const reqMatch = activeRequestsCache.find((r) => r.id === resp.requestId);
  const hospital = resp.hospitalName || reqMatch?.hospitalName;
  const bg = resp.bloodGroup || reqMatch?.bloodGroup;
  if (hospital) {
    return bg ? `${hospital} (${bg})` : hospital;
  }
  return `Request ID: ${resp.requestId.slice(0, 8)}...`;
}

function renderResponseHistory(responses) {
  if (responses.length === 0) {
    historyContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No responses recorded yet.</p></div>';
    return;
  }

  historyContainer.innerHTML = responses
    .map((resp) => {
      const badgeClass =
        resp.responseStatus === 'accepted'
          ? 'badge-success'
          : resp.responseStatus === 'declined'
          ? 'badge-neutral'
          : 'badge-warning';
      return `
        <article class="card card-compact" data-resp-id="${escapeHtml(resp.id)}">
          <div class="card-header" style="margin-bottom: 0.35rem;">
            <div>
              <strong>${escapeHtml(resolveResponseTitle(resp))}</strong>
              <p class="form-hint" style="margin: 0.2rem 0 0;">
                Submitted: ${escapeHtml(formatDateTime(resp.createdAt))} ·
                ${resp.shareContact ? 'Contact shared with requester' : 'In-app coordination only'}
              </p>
              ${resp.note ? `<p class="text-secondary" style="font-size: 0.85rem; margin: 0.3rem 0 0;">Note: ${escapeHtml(resp.note)}</p>` : ''}
            </div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <span class="badge ${badgeClass}">${escapeHtml(resp.responseStatus)}</span>
              ${
                resp.responseStatus === 'accepted'
                  ? '<button type="button" class="btn btn-outline btn-sm" data-withdraw>Withdraw</button>'
                  : ''
              }
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  responses.forEach((resp) => {
    const el = historyContainer.querySelector(`[data-resp-id="${resp.id}"] [data-withdraw]`);
    el?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Withdraw Response',
        message: 'Withdraw your acceptance for this blood request? Your contact number will no longer be shared.',
        confirmText: 'Withdraw',
        danger: true
      });
      if (!ok) return;
      try {
        await withdrawDonorResponse(resp.id);
        showToast('Response withdrawn.', 'info');
        await loadDonorActivity();
      } catch (error) {
        showToast(mapFirestoreError(error), 'error');
      }
    });
  });
}

async function loadDonorActivity() {
  if (!currentUser) return;
  try {
    const [activeReqs, myResponses] = await Promise.all([
      listActiveBloodRequests(),
      listResponsesByDonor(currentUser.uid)
    ]);

    activeRequestsCache = activeReqs;
    responsesByRequestMap = new Map(myResponses.map((r) => [r.requestId, r]));

    renderMatchingRequests();
    renderResponseHistory(myResponses);
    await renderNotificationsPanel(notifContainer, currentUser.uid);
  } catch (error) {
    showToast(mapFirestoreError(error), 'error');
  }
}

scopeFilterSelect.addEventListener('change', renderMatchingRequests);

requireAuthGuard({
  allowedRoles: ['donor'],
  async onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;

    try {
      currentDonorProfile = await getDonorProfile(currentUser.uid);
      renderSummary(currentProfile, currentDonorProfile);
      await loadDonorActivity();
    } catch (error) {
      showToast(error.message || 'Unable to load donor dashboard.', 'error');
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
    renderMatchingRequests();
    showToast('Donor profile updated successfully.', 'success');
  } catch (error) {
    showToast(error.message || 'Failed to update profile.', 'error');
  } finally {
    saveProfileBtn.disabled = false;
    saveProfileBtn.textContent = 'Update Profile';
  }
});

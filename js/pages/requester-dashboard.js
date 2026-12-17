import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import { updateUserProfile } from '../services/user-service.js';
import {
  listRequestsByRequester,
  listResponsesByRequester,
  updateBloodRequestDetails,
  transitionBloodRequestStatus
} from '../services/request-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import { isRequired, validateIndianPhone, getLocalTodayIso } from '../utils/validation.js';
import {
  escapeHtml,
  formatDate,
  formatDateTime,
  formatUrgencyLabel,
  getUrgencyBadgeClass,
  formatRequestStatusLabel,
  getRequestStatusBadgeClass
} from '../utils/formatters.js';
import { showToast } from '../components/toast.js';
import { confirmDialog } from '../components/modal.js';
import { renderNotificationsPanel } from '../components/notifications-panel.js';
import { icon } from '../components/icons.js';

initAppShell();

let currentUser = null;
let currentProfile = null;

const welcomeEl = document.getElementById('requester-welcome');
const form = document.getElementById('requester-profile-form');
const saveBtn = document.getElementById('save-req-profile-btn');
const activeContainer = document.getElementById('active-requests-container');
const historyContainer = document.getElementById('request-history-container');

const kpiActive = document.getElementById('kpi-req-active');
const kpiResponses = document.getElementById('kpi-req-responses');
const kpiFulfilled = document.getElementById('kpi-req-fulfilled');
const kpiCancelled = document.getElementById('kpi-req-cancelled');
const notifContainer = document.getElementById('requester-notifications-container');

function populateProfile(profile) {
  welcomeEl.textContent = `Welcome, ${profile?.fullName || 'Requester'}`;
  form['req-fullName'].value = profile?.fullName || '';
  form['req-phoneNumber'].value = profile?.phoneNumber || '';
  form['req-city'].value = profile?.city || '';
  form['req-locality'].value = profile?.locality || '';
  form['req-consent'].checked = Boolean(profile?.contactConsent);
}

function renderResponsesList(responses) {
  if (!responses.length) {
    return '<p class="form-hint" style="margin-bottom: 0;">No donor responses yet.</p>';
  }
  return responses
    .map((res) => {
      const badgeClass =
        res.responseStatus === 'accepted'
          ? 'badge-success'
          : res.responseStatus === 'declined'
          ? 'badge-neutral'
          : 'badge-warning';
      const contactLine =
        res.responseStatus === 'accepted' && res.shareContact && res.sharedPhone
          ? `<span class="badge badge-teal">${icon('phone', 13)} ${escapeHtml(res.sharedPhone)}</span>`
          : res.responseStatus === 'accepted'
          ? '<span class="form-hint">In-app coordination (phone not shared)</span>'
          : '';
      return `
        <div class="notification-item" style="align-items: center;">
          <div>
            <strong>${escapeHtml(res.donorName || 'Donor')}</strong>
            <span class="text-secondary" style="font-size: 0.85rem;">
              · ${escapeHtml(res.donorLocality || '')}, ${escapeHtml(res.donorCity || '')}
            </span>
            ${res.note ? `<p class="form-hint" style="margin: 0.25rem 0 0;">"${escapeHtml(res.note)}"</p>` : ''}
            <div class="mt-1">${contactLine}</div>
          </div>
          <span class="badge ${badgeClass}">${escapeHtml(res.responseStatus)}</span>
        </div>
      `;
    })
    .join('');
}

function renderActiveRequests(requests, responsesByReqId) {
  if (requests.length === 0) {
    activeContainer.innerHTML = `
      <div class="empty-state">
        <p class="mb-2">You have no active blood requests.</p>
        <a href="/create-request.html" class="btn btn-primary btn-sm">Create Blood Request</a>
      </div>
    `;
    return;
  }

  activeContainer.innerHTML = requests
    .map((req) => {
      const responses = responsesByReqId.get(req.id) || [];
      const findMatchesUrl = `/find-donors.html?bloodGroup=${encodeURIComponent(
        req.bloodGroup
      )}&city=${encodeURIComponent(req.city)}`;
      const todayIso = getLocalTodayIso();

      return `
        <article class="card card-compact" data-request-id="${escapeHtml(req.id)}">
          <div class="card-header">
            <div>
              <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span class="badge badge-blood">${escapeHtml(req.bloodGroup)}</span>
                <span class="badge ${getUrgencyBadgeClass(req.urgency)}">${escapeHtml(
                  formatUrgencyLabel(req.urgency)
                )}</span>
                <span class="badge ${getRequestStatusBadgeClass(req.status)}">${escapeHtml(
                  formatRequestStatusLabel(req.status)
                )}</span>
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
            <a href="${findMatchesUrl}" class="btn btn-outline btn-sm">Find Potential Matches</a>
          </div>

          ${
            req.notes
              ? `<p class="text-secondary" style="font-size: 0.9rem;">${escapeHtml(req.notes)}</p>`
              : ''
          }

          <div class="mt-2">
            <h4 style="font-size: 0.9rem; margin-bottom: 0.5rem;">Donor Responses (${responses.length})</h4>
            <div class="notification-list">${renderResponsesList(responses)}</div>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem;">
            <button type="button" class="btn btn-outline btn-sm" data-action="toggle-edit">Edit Details</button>
            ${
              req.status === 'open'
                ? '<button type="button" class="btn btn-teal btn-sm" data-action="mark-progress">Mark In Progress</button>'
                : ''
            }
            <button type="button" class="btn btn-secondary btn-sm" data-action="mark-fulfilled">Close as Fulfilled</button>
            <button type="button" class="btn btn-outline-crimson btn-sm" data-action="cancel-request">Cancel Request</button>
          </div>

          <!-- Inline Edit Form -->
          <form class="form-grid mt-2 hidden" data-edit-form style="padding-top: 1rem; border-top: 1px solid var(--color-slate-border);">
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Hospital Name</label>
                <input type="text" name="hospitalName" class="form-control" value="${escapeHtml(
                  req.hospitalName
                )}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Units</label>
                <input type="number" name="unitsRequested" class="form-control" min="1" max="10" value="${escapeHtml(
                  req.unitsRequested
                )}" required />
              </div>
            </div>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label">Required Date</label>
                <input type="date" name="requiredDate" class="form-control" min="${todayIso}" value="${escapeHtml(
                  req.requiredDate
                )}" required />
              </div>
              <div class="form-group">
                <label class="form-label">Urgency</label>
                <select name="urgency" class="form-control">
                  <option value="normal" ${req.urgency === 'normal' ? 'selected' : ''}>Normal</option>
                  <option value="urgent" ${req.urgency === 'urgent' ? 'selected' : ''}>Urgent</option>
                  <option value="critical" ${req.urgency === 'critical' ? 'selected' : ''}>Critical</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Notes</label>
              <textarea name="notes" class="form-control" maxlength="500">${escapeHtml(req.notes || '')}</textarea>
            </div>
            <div style="display: flex; gap: 0.5rem;">
              <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
              <button type="button" class="btn btn-outline btn-sm" data-action="cancel-edit">Cancel</button>
            </div>
          </form>
        </article>
      `;
    })
    .join('');

  // Bind card actions
  requests.forEach((req) => {
    const card = activeContainer.querySelector(`[data-request-id="${req.id}"]`);
    if (!card) return;
    const editForm = card.querySelector('[data-edit-form]');

    card.querySelector('[data-action="toggle-edit"]')?.addEventListener('click', () => {
      editForm.classList.toggle('hidden');
    });
    card.querySelector('[data-action="cancel-edit"]')?.addEventListener('click', () => {
      editForm.classList.add('hidden');
    });

    editForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await updateBloodRequestDetails(req.id, {
          hospitalName: editForm.hospitalName.value,
          unitsRequested: editForm.unitsRequested.value,
          requiredDate: editForm.requiredDate.value,
          urgency: editForm.urgency.value,
          notes: editForm.notes.value
        });
        showToast('Request details updated.', 'success');
        await loadDashboardData();
      } catch (error) {
        showToast(error.message || mapFirestoreError(error), 'error');
      }
    });

    card.querySelector('[data-action="mark-progress"]')?.addEventListener('click', async () => {
      try {
        await transitionBloodRequestStatus(req.id, req.status, 'in_progress');
        showToast('Request marked In Progress.', 'success');
        await loadDashboardData();
      } catch (error) {
        showToast(error.message || mapFirestoreError(error), 'error');
      }
    });

    card.querySelector('[data-action="mark-fulfilled"]')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Close Fulfilled Request',
        message: 'Mark this blood request as fulfilled and move it to your history?',
        confirmText: 'Mark Fulfilled'
      });
      if (!ok) return;
      try {
        await transitionBloodRequestStatus(req.id, req.status, 'fulfilled');
        showToast('Blood request marked fulfilled.', 'success');
        await loadDashboardData();
      } catch (error) {
        showToast(error.message || mapFirestoreError(error), 'error');
      }
    });

    card.querySelector('[data-action="cancel-request"]')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Cancel Blood Request',
        message: 'Are you sure you want to cancel this blood request?',
        confirmText: 'Cancel Request',
        danger: true
      });
      if (!ok) return;
      try {
        await transitionBloodRequestStatus(req.id, req.status, 'cancelled');
        showToast('Blood request cancelled.', 'info');
        await loadDashboardData();
      } catch (error) {
        showToast(error.message || mapFirestoreError(error), 'error');
      }
    });
  });
}

function renderHistory(requests) {
  if (requests.length === 0) {
    historyContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No closed requests yet.</p></div>';
    return;
  }

  historyContainer.innerHTML = requests
    .map(
      (req) => `
      <article class="card card-compact">
        <div class="card-header" style="margin-bottom: 0.4rem;">
          <div>
            <strong>${escapeHtml(req.hospitalName)}</strong>
            <div class="meta-row" style="margin-top: 0.25rem;">
              <span>${escapeHtml(req.bloodGroup)} · ${escapeHtml(req.unitsRequested)} unit(s)</span>
              <span>${escapeHtml(req.locality)}, ${escapeHtml(req.city)}</span>
              <span>Closed: ${escapeHtml(formatDateTime(req.closedAt || req.updatedAt))}</span>
            </div>
          </div>
          <span class="badge ${getRequestStatusBadgeClass(req.status)}">${escapeHtml(
            formatRequestStatusLabel(req.status)
          )}</span>
        </div>
      </article>
    `
    )
    .join('');
}

async function loadDashboardData() {
  if (!currentUser) return;
  try {
    const [allRequests, allResponses] = await Promise.all([
      listRequestsByRequester(currentUser.uid),
      listResponsesByRequester(currentUser.uid)
    ]);
    const active = allRequests.filter((r) => r.status === 'open' || r.status === 'in_progress');
    const history = allRequests.filter((r) => r.status === 'fulfilled' || r.status === 'cancelled');

    const responsesByReqId = new Map();
    for (const resp of allResponses) {
      if (!responsesByReqId.has(resp.requestId)) {
        responsesByReqId.set(resp.requestId, []);
      }
      responsesByReqId.get(resp.requestId).push(resp);
    }

    let totalResponses = 0;
    for (const req of active) {
      totalResponses += (responsesByReqId.get(req.id) || []).length;
    }

    kpiActive.textContent = String(active.length);
    kpiResponses.textContent = String(totalResponses);
    kpiFulfilled.textContent = String(history.filter((r) => r.status === 'fulfilled').length);
    kpiCancelled.textContent = String(history.filter((r) => r.status === 'cancelled').length);

    renderActiveRequests(active, responsesByReqId);
    renderHistory(history);
    await renderNotificationsPanel(notifContainer, currentUser.uid);
  } catch (error) {
    showToast(mapFirestoreError(error), 'error');
  }
}

requireAuthGuard({
  allowedRoles: ['requester'],
  async onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;
    populateProfile(currentProfile);
    await loadDashboardData();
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

import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import {
  listAllUsers,
  listAllDonorProfiles,
  listAllVolunteerProfiles,
  listAllBloodRequests,
  listAdminReports,
  setUserActiveStatus,
  moderateBloodRequestStatus,
  reviewAdminReport
} from '../services/admin-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import {
  escapeHtml,
  formatRoleLabel,
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  formatUrgencyLabel,
  getUrgencyBadgeClass,
  formatRequestStatusLabel,
  getRequestStatusBadgeClass,
  formatDateTime
} from '../utils/formatters.js';
import { showToast } from '../components/toast.js';
import { confirmDialog } from '../components/modal.js';

initAppShell();

let currentAdminUid = null;
let usersCache = [];

const welcomeEl = document.getElementById('admin-welcome');
const refreshBtn = document.getElementById('admin-refresh-btn');

const kpiUsers = document.getElementById('kpi-total-users');
const kpiDonors = document.getElementById('kpi-total-donors');
const kpiVolunteers = document.getElementById('kpi-total-volunteers');
const kpiActiveReqs = document.getElementById('kpi-active-requests');
const kpiCompletedReqs = document.getElementById('kpi-completed-requests');
const kpiPendingReports = document.getElementById('kpi-pending-reports');

const reportsContainer = document.getElementById('admin-reports-container');
const usersTbody = document.getElementById('admin-users-tbody');
const userSearchInput = document.getElementById('admin-user-search');
const userRoleFilter = document.getElementById('admin-user-role-filter');
const requestsTbody = document.getElementById('admin-requests-tbody');
const donorsTbody = document.getElementById('admin-donors-tbody');

function renderUsersTable() {
  const q = userSearchInput.value.trim().toLowerCase();
  const roleFilter = userRoleFilter.value;

  const filtered = usersCache.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (q) {
      const hay = `${u.fullName || ''} ${u.email || ''} ${u.city || ''} ${u.locality || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    usersTbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-secondary">No matching user records.</td></tr>';
    return;
  }

  usersTbody.innerHTML = filtered
    .map((u) => {
      const active = u.isActive !== false;
      const isSelf = u.uid === currentAdminUid || u.id === currentAdminUid;
      return `
        <tr>
          <td><strong>${escapeHtml(u.fullName || '—')}</strong></td>
          <td>${escapeHtml(u.email || '—')}</td>
          <td><span class="badge badge-neutral">${escapeHtml(formatRoleLabel(u.role))}</span></td>
          <td>${escapeHtml(u.locality || '')}, ${escapeHtml(u.city || '')}</td>
          <td><span class="badge ${active ? 'badge-success' : 'badge-danger'}">${
        active ? 'Active' : 'Suspended'
      }</span></td>
          <td>
            ${
              isSelf
                ? '<span class="form-hint">Current Admin</span>'
                : `<button type="button" class="btn btn-sm ${
                    active ? 'btn-outline-crimson' : 'btn-teal'
                  }" data-toggle-user="${escapeHtml(u.uid || u.id)}" data-next-active="${String(!active)}">
                    ${active ? 'Deactivate' : 'Reactivate'}
                  </button>`
            }
          </td>
        </tr>
      `;
    })
    .join('');

  usersTbody.querySelectorAll('[data-toggle-user]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const uid = btn.getAttribute('data-toggle-user');
      const nextActive = btn.getAttribute('data-next-active') === 'true';
      const ok = await confirmDialog({
        title: nextActive ? 'Reactivate Account' : 'Deactivate Account',
        message: nextActive
          ? 'Restore platform access for this user account?'
          : 'Suspend this user account from submitting requests or responses?',
        confirmText: nextActive ? 'Reactivate' : 'Deactivate',
        danger: !nextActive
      });
      if (!ok) return;

      btn.disabled = true;
      try {
        await setUserActiveStatus(uid, nextActive);
        showToast(`User account ${nextActive ? 'reactivated' : 'deactivated'}.`, 'success');
        await loadAdminData();
      } catch (error) {
        showToast(mapFirestoreError(error), 'error');
        btn.disabled = false;
      }
    });
  });
}

function renderReports(reports) {
  if (reports.length === 0) {
    reportsContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No moderation reports submitted.</p></div>';
    return;
  }

  reportsContainer.innerHTML = reports
    .map((rep) => {
      const statusBadge =
        rep.status === 'pending'
          ? 'badge-warning'
          : rep.status === 'resolved'
          ? 'badge-success'
          : 'badge-neutral';
      return `
        <article class="card card-compact" data-report-id="${escapeHtml(rep.id)}">
          <div class="card-header" style="margin-bottom: 0.4rem;">
            <div>
              <span class="badge ${statusBadge}">${escapeHtml(rep.status)}</span>
              <span class="badge badge-neutral">${escapeHtml(rep.targetType)}</span>
              <strong style="margin-left: 0.4rem;">Target: ${escapeHtml(rep.targetId)}</strong>
              <p class="text-secondary" style="font-size: 0.88rem; margin: 0.35rem 0 0;">${escapeHtml(
                rep.reason
              )}</p>
              <span class="form-hint">Reported: ${escapeHtml(formatDateTime(rep.createdAt))}</span>
            </div>
            ${
              rep.status === 'pending'
                ? `
                  <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
                    <button type="button" class="btn btn-teal btn-sm" data-report-action="resolved">Resolve</button>
                    <button type="button" class="btn btn-outline btn-sm" data-report-action="dismissed">Dismiss</button>
                  </div>
                `
                : ''
            }
          </div>
        </article>
      `;
    })
    .join('');

  reports.forEach((rep) => {
    const card = reportsContainer.querySelector(`[data-report-id="${rep.id}"]`);
    card?.querySelectorAll('[data-report-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextStatus = btn.getAttribute('data-report-action');
        btn.disabled = true;
        try {
          await reviewAdminReport(rep.id, nextStatus, currentAdminUid);
          showToast(`Report marked ${nextStatus}.`, 'success');
          await loadAdminData();
        } catch (error) {
          showToast(mapFirestoreError(error), 'error');
          btn.disabled = false;
        }
      });
    });
  });
}

function renderRequestsTable(requests) {
  if (requests.length === 0) {
    requestsTbody.innerHTML =
      '<tr><td colspan="7" class="text-center text-secondary">No blood requests found.</td></tr>';
    return;
  }

  requestsTbody.innerHTML = requests
    .map(
      (req) => `
      <tr>
        <td><strong>${escapeHtml(req.hospitalName)}</strong></td>
        <td><span class="badge badge-blood">${escapeHtml(req.bloodGroup)}</span></td>
        <td>${escapeHtml(req.locality)}, ${escapeHtml(req.city)}</td>
        <td><span class="badge ${getUrgencyBadgeClass(req.urgency)}">${escapeHtml(
        formatUrgencyLabel(req.urgency)
      )}</span></td>
        <td><span class="badge ${getRequestStatusBadgeClass(req.status)}">${escapeHtml(
        formatRequestStatusLabel(req.status)
      )}</span></td>
        <td>${escapeHtml(formatDateTime(req.createdAt))}</td>
        <td>
          ${
            req.status === 'open' || req.status === 'in_progress'
              ? `<button type="button" class="btn btn-outline-crimson btn-sm" data-cancel-req="${escapeHtml(
                  req.id
                )}">Moderate / Cancel</button>`
              : '<span class="form-hint">Closed</span>'
          }
        </td>
      </tr>
    `
    )
    .join('');

  requestsTbody.querySelectorAll('[data-cancel-req]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const reqId = btn.getAttribute('data-cancel-req');
      const ok = await confirmDialog({
        title: 'Moderate Blood Request',
        message: 'Cancel this blood request as an administrator?',
        confirmText: 'Cancel Request',
        danger: true
      });
      if (!ok) return;

      btn.disabled = true;
      try {
        await moderateBloodRequestStatus(reqId, 'cancelled');
        showToast('Blood request cancelled by moderator.', 'info');
        await loadAdminData();
      } catch (error) {
        showToast(mapFirestoreError(error), 'error');
        btn.disabled = false;
      }
    });
  });
}

function renderDonorsTable(donors) {
  if (donors.length === 0) {
    donorsTbody.innerHTML =
      '<tr><td colspan="5" class="text-center text-secondary">No donor profiles found.</td></tr>';
    return;
  }

  donorsTbody.innerHTML = donors
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.displayName || '—')}</strong></td>
        <td><span class="badge badge-blood">${escapeHtml(d.bloodGroup)}</span></td>
        <td>${escapeHtml(d.locality || '')}, ${escapeHtml(d.city || '')}</td>
        <td><span class="badge ${getAvailabilityBadgeClass(d.availability)}">${escapeHtml(
        formatAvailabilityLabel(d.availability)
      )}</span></td>
        <td>${d.contactConsent ? 'Yes' : 'No'}</td>
      </tr>
    `
    )
    .join('');
}

async function loadAdminData() {
  refreshBtn.disabled = true;
  try {
    const [users, donors, volunteers, requests, reports] = await Promise.all([
      listAllUsers(),
      listAllDonorProfiles(),
      listAllVolunteerProfiles(),
      listAllBloodRequests(),
      listAdminReports()
    ]);

    usersCache = users;

    kpiUsers.textContent = String(users.length);
    kpiDonors.textContent = String(donors.length);
    kpiVolunteers.textContent = String(volunteers.length);
    kpiActiveReqs.textContent = String(
      requests.filter((r) => r.status === 'open' || r.status === 'in_progress').length
    );
    kpiCompletedReqs.textContent = String(requests.filter((r) => r.status === 'fulfilled').length);
    kpiPendingReports.textContent = String(reports.filter((rep) => rep.status === 'pending').length);

    renderReports(reports);
    renderUsersTable();
    renderRequestsTable(requests);
    renderDonorsTable(donors);
  } catch (error) {
    showToast(mapFirestoreError(error), 'error');
  } finally {
    refreshBtn.disabled = false;
  }
}

userSearchInput.addEventListener('input', renderUsersTable);
userRoleFilter.addEventListener('change', renderUsersTable);
refreshBtn.addEventListener('click', loadAdminData);

requireAuthGuard({
  requireAdmin: true,
  async onAuthorized(session) {
    currentAdminUid = session.user.uid;
    welcomeEl.textContent = `Administrator Console — ${session.user.displayName || session.user.email}`;
    await loadAdminData();
  }
});

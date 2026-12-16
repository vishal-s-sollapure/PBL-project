import { initAppShell } from '../app.js';
import { requireAuthGuard } from '../utils/guards.js';
import {
  getVolunteerProfile,
  upsertVolunteerProfile,
  listVolunteerTasks,
  claimOrDeclineVolunteerTask,
  updateVolunteerTaskStatus
} from '../services/volunteer-service.js';
import { updateUserProfile } from '../services/user-service.js';
import { listActiveBloodRequests } from '../services/request-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import {
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  formatTaskTypeLabel,
  formatUrgencyLabel,
  getUrgencyBadgeClass,
  formatDate,
  formatDateTime,
  escapeHtml
} from '../utils/formatters.js';
import { isRequired, validateIndianPhone, VOLUNTEER_TASK_TYPES } from '../utils/validation.js';
import { showToast } from '../components/toast.js';
import { confirmDialog } from '../components/modal.js';
import { renderNotificationsPanel } from '../components/notifications-panel.js';
import { icon } from '../components/icons.js';

initAppShell();

let currentUser = null;
let currentProfile = null;
let currentVolProfile = null;
let activeRequestsCache = [];
let tasksByRequestMap = new Map();

const welcomeEl = document.getElementById('volunteer-welcome');
const kpiAvailability = document.getElementById('kpi-vol-availability');
const kpiLocation = document.getElementById('kpi-vol-location');
const kpiCategories = document.getElementById('kpi-vol-categories');
const kpiTasks = document.getElementById('kpi-vol-tasks');

const form = document.getElementById('volunteer-profile-form');
const saveBtn = document.getElementById('save-vol-profile-btn');
const tasksContainer = document.getElementById('volunteer-tasks-container');
const opportunitiesContainer = document.getElementById('volunteer-opportunities-container');
const historyContainer = document.getElementById('volunteer-history-container');
const scopeSelect = document.getElementById('vol-scope-filter');
const notifContainer = document.getElementById('volunteer-notifications-container');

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

function getTaskStatusBadge(status) {
  if (status === 'completed') return 'badge-success';
  if (status === 'in_progress') return 'badge-teal';
  if (status === 'declined') return 'badge-neutral';
  return 'badge-warning';
}

function resolveTaskTitle(task) {
  const reqMatch = activeRequestsCache.find((r) => r.id === task.requestId);
  const hospital = task.hospitalName || reqMatch?.hospitalName;
  const bg = task.bloodGroup || reqMatch?.bloodGroup;
  if (hospital) {
    return bg ? `${hospital} (${bg})` : hospital;
  }
  return `Request ID: ${task.requestId.slice(0, 8)}...`;
}

function renderMyTasks(tasks) {
  const active = tasks.filter((t) => t.taskStatus === 'assigned' || t.taskStatus === 'in_progress');
  const history = tasks.filter((t) => t.taskStatus === 'completed' || t.taskStatus === 'declined');

  kpiTasks.textContent = String(active.length);

  if (active.length === 0) {
    tasksContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No active assistance tasks. Accept a coordination request below.</p></div>';
  } else {
    tasksContainer.innerHTML = active
      .map(
        (task) => `
        <article class="card card-compact" data-task-id="${escapeHtml(task.id)}">
          <div class="card-header" style="margin-bottom: 0.45rem;">
            <div>
              <span class="badge badge-teal">${escapeHtml(formatTaskTypeLabel(task.taskType))}</span>
              <span class="badge ${getTaskStatusBadge(task.taskStatus)}">${escapeHtml(
                task.taskStatus.replace(/_/g, ' ')
              )}</span>
              <h3 class="card-title mt-1">${escapeHtml(resolveTaskTitle(task))}</h3>
              ${
                task.description
                  ? `<p class="text-secondary" style="font-size: 0.88rem; margin: 0.25rem 0 0;">${escapeHtml(
                      task.description
                    )}</p>`
                  : ''
              }
            </div>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.65rem;">
            ${
              task.taskStatus === 'assigned'
                ? '<button type="button" class="btn btn-teal btn-sm" data-task-status="in_progress">Start Assistance</button>'
                : ''
            }
            <button type="button" class="btn btn-secondary btn-sm" data-task-status="completed">Mark Completed</button>
            <button type="button" class="btn btn-outline btn-sm" data-task-status="declined">Decline</button>
          </div>
        </article>
      `
      )
      .join('');

    active.forEach((task) => {
      const card = tasksContainer.querySelector(`[data-task-id="${task.id}"]`);
      const actionBtns = card?.querySelectorAll('[data-task-status]') || [];
      actionBtns.forEach((btn) => {
        btn.addEventListener('click', async () => {
          const next = btn.getAttribute('data-task-status');
          if (next === 'declined') {
            const ok = await confirmDialog({
              title: 'Decline Assistance Task',
              message: 'Decline this coordination task?',
              confirmText: 'Decline',
              danger: true
            });
            if (!ok) return;
          }
          actionBtns.forEach((b) => { b.disabled = true; });
          try {
            await updateVolunteerTaskStatus(task.id, next);
            showToast(`Task updated to ${next.replace(/_/g, ' ')}.`, 'success');
            await loadVolunteerWorkspace();
          } catch (error) {
            showToast(mapFirestoreError(error), 'error');
            actionBtns.forEach((b) => { b.disabled = false; });
          }
        });
      });
    });
  }

  if (history.length === 0) {
    historyContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No completed or declined tasks yet.</p></div>';
  } else {
    historyContainer.innerHTML = history
      .map(
        (task) => `
        <article class="card card-compact">
          <div class="card-header" style="margin-bottom: 0;">
            <div>
              <strong>${escapeHtml(resolveTaskTitle(task))}</strong>
              <p class="form-hint" style="margin: 0.2rem 0 0;">
                ${escapeHtml(formatTaskTypeLabel(task.taskType))} · Updated: ${escapeHtml(
                  formatDateTime(task.updatedAt || task.createdAt)
                )}
              </p>
            </div>
            <span class="badge ${getTaskStatusBadge(task.taskStatus)}">${escapeHtml(task.taskStatus)}</span>
          </div>
        </article>
      `
      )
      .join('');
  }
}

function renderOpportunities() {
  const scope = scopeSelect.value;
  const volCity = (currentVolProfile?.cityNormalized || currentProfile?.city || '').toLowerCase();

  const list = activeRequestsCache.filter((req) => {
    if (req.requesterId === currentUser.uid) return false;
    if (tasksByRequestMap.has(req.id)) return false;
    if (scope === 'city' && volCity) {
      return (req.cityNormalized || '').includes(volCity);
    }
    return true;
  });

  if (list.length === 0) {
    opportunitiesContainer.innerHTML =
      '<div class="empty-state"><p style="margin-bottom: 0;">No unassigned open requests match this area filter.</p></div>';
    return;
  }

  const preferredCategories = currentVolProfile?.assistanceTypes || ['donor_coordination'];
  const orderedCategories = [...new Set([...preferredCategories, ...VOLUNTEER_TASK_TYPES])];

  opportunitiesContainer.innerHTML = list
    .map(
      (req) => `
      <article class="card card-compact" data-opp-id="${escapeHtml(req.id)}">
        <div class="card-header" style="margin-bottom: 0.45rem;">
          <div>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              <span class="badge badge-blood">${escapeHtml(req.bloodGroup)}</span>
              <span class="badge ${getUrgencyBadgeClass(req.urgency)}">${escapeHtml(
                formatUrgencyLabel(req.urgency)
              )}</span>
            </div>
            <h3 class="card-title mt-1">${escapeHtml(req.hospitalName)}</h3>
            <div class="meta-row">
              <span class="meta-item">${icon('mapPin', 14)} ${escapeHtml(req.locality)}, ${escapeHtml(
                req.city
              )}</span>
              <span class="meta-item">${icon('calendar', 14)} ${escapeHtml(formatDate(req.requiredDate))}</span>
            </div>
          </div>
        </div>

        <div class="form-grid" style="gap: 0.55rem; margin-top: 0.65rem; padding-top: 0.65rem; border-top: 1px solid var(--color-slate-border);">
          <select class="form-control" data-task-type style="min-height: 38px; font-size: 0.86rem;">
            ${orderedCategories
              .map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(formatTaskTypeLabel(cat))}</option>`)
              .join('')}
          </select>
          <input type="text" class="form-control" data-task-note maxlength="250" placeholder="Optional coordination note (non-medical)" style="min-height: 38px; font-size: 0.86rem;" />
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button type="button" class="btn btn-teal btn-sm" data-opp-action="in_progress">Accept Assistance Task</button>
            <button type="button" class="btn btn-outline btn-sm" data-opp-action="declined">Decline</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');

  list.forEach((req) => {
    const card = opportunitiesContainer.querySelector(`[data-opp-id="${req.id}"]`);
    if (!card) return;
    const actionBtns = card.querySelectorAll('[data-opp-action]');

    actionBtns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        const status = btn.getAttribute('data-opp-action');
        const taskType = card.querySelector('[data-task-type]').value;
        const note = card.querySelector('[data-task-note]').value;
        actionBtns.forEach((b) => { b.disabled = true; });

        try {
          await claimOrDeclineVolunteerTask({
            requestId: req.id,
            requesterId: req.requesterId,
            volunteerId: currentUser.uid,
            volunteerName: currentProfile?.fullName || 'Emergency Volunteer',
            hospitalName: req.hospitalName || '',
            bloodGroup: req.bloodGroup || '',
            taskType,
            taskStatus: status,
            description: note || `${req.hospitalName} (${req.locality}, ${req.city})`
          });
          showToast(
            status === 'in_progress'
              ? 'Assistance task accepted. Requester notified.'
              : 'Request declined.',
            status === 'in_progress' ? 'success' : 'info'
          );
          await loadVolunteerWorkspace();
        } catch (error) {
          showToast(error.message || mapFirestoreError(error), 'error');
          actionBtns.forEach((b) => { b.disabled = false; });
        }
      });
    });
  });
}

async function loadVolunteerWorkspace() {
  if (!currentUser) return;
  try {
    const [tasks, openReqs] = await Promise.all([
      listVolunteerTasks(currentUser.uid),
      listActiveBloodRequests()
    ]);

    activeRequestsCache = openReqs;
    tasksByRequestMap = new Map(tasks.map((t) => [t.requestId, t]));

    renderMyTasks(tasks);
    renderOpportunities();
    await renderNotificationsPanel(notifContainer, currentUser.uid);
  } catch (error) {
    showToast(mapFirestoreError(error), 'error');
  }
}

scopeSelect.addEventListener('change', renderOpportunities);

requireAuthGuard({
  allowedRoles: ['volunteer'],
  async onAuthorized(session) {
    currentUser = session.user;
    currentProfile = session.profile;

    try {
      currentVolProfile = await getVolunteerProfile(currentUser.uid);
      renderSummary(currentProfile, currentVolProfile);
      await loadVolunteerWorkspace();
    } catch (error) {
      showToast(error.message || 'Failed to load volunteer workspace.', 'error');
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
    renderOpportunities();
    showToast('Volunteer profile updated.', 'success');
  } catch (error) {
    showToast(error.message || 'Unable to save volunteer profile.', 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Volunteer Profile';
  }
});

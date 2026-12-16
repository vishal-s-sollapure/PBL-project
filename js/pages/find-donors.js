import { initAppShell } from '../app.js';
import { searchDonors } from '../services/donor-service.js';
import { mapFirestoreError } from '../firebase/firestore.js';
import {
  escapeHtml,
  formatAvailabilityLabel,
  getAvailabilityBadgeClass,
  formatDateTime
} from '../utils/formatters.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';

const authCard = document.getElementById('auth-required-card');
const workspace = document.getElementById('discovery-workspace');
const filterForm = document.getElementById('donor-filter-form');
const resetBtn = document.getElementById('reset-filters-btn');
const resultsContainer = document.getElementById('donor-results-container');
const resultsCount = document.getElementById('results-count');
const applyBtn = document.getElementById('apply-filters-btn');

// Read optional URL presets (?bloodGroup=O+&city=Bengaluru)
const params = new URLSearchParams(window.location.search);
if (params.get('bloodGroup')) {
  filterForm['filter-bloodGroup'].value = params.get('bloodGroup');
}
if (params.get('city')) {
  filterForm['filter-city'].value = params.get('city');
}

function showSkeletons() {
  resultsContainer.innerHTML = Array.from({ length: 3 })
    .map(
      () => `
      <div class="card card-compact">
        <div class="skeleton" style="height: 20px; width: 60%; margin-bottom: 10px;"></div>
        <div class="skeleton" style="height: 14px; width: 80%; margin-bottom: 8px;"></div>
        <div class="skeleton" style="height: 36px; width: 100%;"></div>
      </div>
    `
    )
    .join('');
}

function renderDonors(donors) {
  resultsCount.textContent = `${donors.length} Potential Donor${donors.length === 1 ? '' : 's'} Found`;

  if (donors.length === 0) {
    resultsContainer.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-state-icon">${icon('search', 22)}</div>
        <h3>No matching donors found</h3>
        <p class="text-secondary" style="margin-bottom: 1rem;">
          Try broadening your locality or availability filters, or submit a blood request so nearby donors can respond.
        </p>
        <a href="/create-request.html" class="btn btn-primary btn-sm">Submit Blood Request</a>
      </div>
    `;
    return;
  }

  resultsContainer.innerHTML = donors
    .map((donor) => {
      const avail = donor.availability || 'available';
      const reqUrl = `/create-request.html?bloodGroup=${encodeURIComponent(
        donor.bloodGroup || ''
      )}&city=${encodeURIComponent(donor.city || '')}`;
      return `
        <article class="card card-compact">
          <div class="card-header" style="margin-bottom: 0.65rem;">
            <div>
              <h3 class="card-title">${escapeHtml(donor.displayName || 'Registered Donor')}</h3>
              <p class="card-subtitle">${icon('mapPin', 14)} ${escapeHtml(donor.locality || '')}, ${escapeHtml(donor.city || '')}</p>
            </div>
            <span class="badge badge-blood" style="font-size: 0.92rem;">${escapeHtml(donor.bloodGroup)}</span>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.85rem;">
            <span class="badge ${getAvailabilityBadgeClass(avail)}">${escapeHtml(
              formatAvailabilityLabel(avail)
            )}</span>
            ${
              donor.contactConsent
                ? '<span class="badge badge-teal">Consented Coordination</span>'
                : '<span class="badge badge-neutral">In-App Only</span>'
            }
          </div>

          <p class="form-hint" style="margin-bottom: 0.85rem;">
            Updated: ${escapeHtml(formatDateTime(donor.lastAvailabilityUpdate || donor.profileUpdatedAt))}
          </p>

          <a href="${reqUrl}" class="btn btn-outline-crimson btn-sm" style="width: 100%;">
            Coordinate via Blood Request
          </a>
        </article>
      `;
    })
    .join('');
}

async function runSearch() {
  showSkeletons();
  applyBtn.disabled = true;
  try {
    const donors = await searchDonors({
      bloodGroup: filterForm['filter-bloodGroup'].value,
      city: filterForm['filter-city'].value,
      locality: filterForm['filter-locality'].value,
      availability: filterForm['filter-availability'].value
    });
    renderDonors(donors);
  } catch (error) {
    const msg = mapFirestoreError(error);
    showToast(msg, 'error');
    resultsContainer.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <p class="text-crimson">${escapeHtml(msg)}</p>
      </div>
    `;
  } finally {
    applyBtn.disabled = false;
  }
}

let hasLoadedInitial = false;

initAppShell({
  onSession(session) {
    if (!session.user) {
      authCard.classList.remove('hidden');
      workspace.classList.add('hidden');
      hasLoadedInitial = false;
      return;
    }

    authCard.classList.add('hidden');
    workspace.classList.remove('hidden');
    if (!hasLoadedInitial) {
      hasLoadedInitial = true;
      runSearch();
    }
  }
});

filterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  runSearch();
});

resetBtn.addEventListener('click', () => {
  filterForm.reset();
  runSearch();
});

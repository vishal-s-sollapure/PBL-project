import { icon } from './icons.js';
import { logoutUser } from '../firebase/auth.js';
import { getDashboardPathForRole } from '../utils/guards.js';
import { escapeHtml } from '../utils/formatters.js';

function isActivePath(href) {
  const path = window.location.pathname;
  if (href === '/index.html') {
    return path === '/' || path === '/index.html';
  }
  return path === href || path === href.replace('.html', '');
}

/**
 * Renders the top navigation bar with role-aware links.
 */
export function renderNavbar(targetEl, session = { user: null, profile: null, isAdmin: false }) {
  if (!targetEl) return;

  const { user, profile, isAdmin } = session;
  const dashboardPath = user ? getDashboardPathForRole(profile?.role, isAdmin) : null;
  const displayName = profile?.fullName || user?.displayName || user?.email || 'Account';

  const navLinks = [
    { href: '/index.html', label: 'Home' },
    { href: '/find-donors.html', label: 'Find Donors' },
    { href: '/create-request.html', label: 'Request Blood' }
  ];

  if (dashboardPath) {
    navLinks.push({ href: dashboardPath, label: 'Dashboard' });
  }

  targetEl.innerHTML = `
    <header class="site-header">
      <div class="container navbar">
        <a href="/index.html" class="brand-link" aria-label="LifeLink Home">
          <span class="brand-mark">${icon('droplet', 20)}</span>
          <span>
            LifeLink
            <span class="brand-sub">Blood Donor &amp; Volunteer Network</span>
          </span>
        </a>

        <button type="button" class="nav-toggle" id="nav-toggle-btn" aria-expanded="false" aria-controls="primary-nav-menu" aria-label="Toggle navigation menu">
          ${icon('menu', 22)}
        </button>

        <div class="nav-menu" id="primary-nav-menu" style="display: flex; align-items: center; gap: 1rem;">
          <nav aria-label="Primary navigation">
            <ul class="nav-links">
              ${navLinks
                .map(
                  (item) => `
                  <li>
                    <a href="${item.href}" class="nav-link ${isActivePath(item.href) ? 'active' : ''}">
                      ${escapeHtml(item.label)}
                    </a>
                  </li>
                `
                )
                .join('')}
            </ul>
          </nav>

          <div class="nav-actions">
            ${
              user
                ? `
                  <span class="badge badge-neutral" title="Signed in account">${escapeHtml(displayName)}</span>
                  <button type="button" class="btn btn-outline btn-sm" id="nav-logout-btn">Log out</button>
                `
                : `
                  <a href="/login.html" class="btn btn-outline btn-sm">Sign in</a>
                  <a href="/register.html" class="btn btn-primary btn-sm">Register</a>
                `
            }
          </div>
        </div>
      </div>
    </header>
  `;

  // Ensure mobile menu behaves cleanly without inline style override on mobile
  const navMenu = targetEl.querySelector('#primary-nav-menu');
  const toggleBtn = targetEl.querySelector('#nav-toggle-btn');

  const syncMenuStyle = () => {
    if (window.innerWidth <= 820) {
      navMenu.style.display = navMenu.classList.contains('open') ? 'flex' : 'none';
    } else {
      navMenu.style.display = 'flex';
      navMenu.classList.remove('open');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  };
  syncMenuStyle();
  window.addEventListener('resize', syncMenuStyle);

  toggleBtn?.addEventListener('click', () => {
    const isOpen = navMenu.classList.toggle('open');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    syncMenuStyle();
  });

  targetEl.querySelector('#nav-logout-btn')?.addEventListener('click', async () => {
    await logoutUser();
    window.location.href = '/index.html';
  });
}

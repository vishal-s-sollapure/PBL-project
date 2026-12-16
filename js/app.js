import { isFirebaseConfigured } from './firebase/firebase-config.js';
import { renderNavbar } from './components/navbar.js';
import { renderFooter, renderMedicalDisclaimer } from './components/footer.js';
import { watchSession } from './utils/guards.js';

/**
 * Shared page bootstrapper:
 * - Renders config banner if Firebase `.env` is missing
 * - Renders navbar, footer, and medical disclaimer placeholders
 * - Subscribes to auth/profile state and triggers optional callback
 */
export function initAppShell({ onSession } = {}) {
  const navbarRoot = document.getElementById('navbar-root');
  const footerRoot = document.getElementById('footer-root');
  const disclaimerRoot = document.getElementById('disclaimer-root');

  if (!isFirebaseConfigured() && !document.getElementById('firebase-config-banner')) {
    const banner = document.createElement('div');
    banner.id = 'firebase-config-banner';
    banner.className = 'config-warning-banner';
    banner.textContent =
      'Firebase configuration is not set yet. Copy .env.example to .env with your Firebase Web App credentials to enable live authentication and Firestore.';
    document.body.prepend(banner);
  }

  renderNavbar(navbarRoot, { user: null, profile: null, isAdmin: false });
  renderFooter(footerRoot);
  renderMedicalDisclaimer(disclaimerRoot);

  return watchSession((session) => {
    renderNavbar(navbarRoot, session);
    if (typeof onSession === 'function') {
      onSession(session);
    }
  });
}

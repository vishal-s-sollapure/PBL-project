import { subscribeAuthState, hasAdminClaim, logoutUser } from '../firebase/auth.js';
import { doc, getDoc, requireDb } from '../firebase/firestore.js';

export function getDashboardPathForRole(role, isAdmin = false) {
  if (isAdmin) return '/admin-dashboard.html';
  const map = {
    donor: '/donor-dashboard.html',
    requester: '/requester-dashboard.html',
    volunteer: '/volunteer-dashboard.html'
  };
  return map[role] || '/index.html';
}

/**
 * Resolves the current authenticated user, their Firestore profile, and verified admin claim.
 */
export function watchSession(onSessionReady) {
  return subscribeAuthState(async (user) => {
    if (!user) {
      onSessionReady({ user: null, profile: null, isAdmin: false });
      return;
    }

    try {
      const db = requireDb();
      const [userSnap, adminClaim] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        hasAdminClaim(user)
      ]);
      const profile = userSnap.exists() ? userSnap.data() : null;
      onSessionReady({ user, profile, isAdmin: adminClaim });
    } catch (error) {
      console.error('Failed to resolve user session:', error);
      onSessionReady({ user, profile: null, isAdmin: false, error });
    }
  });
}

/**
 * Protects private routes and redirects unauthenticated or unauthorized users.
 * @param {object} options
 * @param {string[]} [options.allowedRoles] - Permitted Firestore roles (e.g., ['donor'])
 * @param {boolean} [options.requireAdmin] - Require Firebase Auth admin custom claim
 * @param {(ctx: { user, profile, isAdmin }) => void} options.onAuthorized
 */
export function requireAuthGuard({ allowedRoles = null, requireAdmin = false, onAuthorized }) {
  return watchSession(async (session) => {
    if (!session.user) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.replace(`/login.html?next=${next}`);
      return;
    }

    if (session.profile && session.profile.isActive === false) {
      await logoutUser();
      window.location.replace('/login.html?disabled=1');
      return;
    }

    if (!session.profile && !session.isAdmin) {
      await logoutUser();
      window.location.replace('/login.html?incomplete=1');
      return;
    }

    if (requireAdmin && !session.isAdmin) {
      const fallback = getDashboardPathForRole(session.profile?.role, false);
      window.location.replace(`${fallback}?unauthorized=admin`);
      return;
    }

    if (allowedRoles) {
      const userRole = session.profile?.role;
      if (!userRole || !allowedRoles.includes(userRole)) {
        const fallback = getDashboardPathForRole(userRole, session.isAdmin);
        window.location.replace(fallback);
        return;
      }
    }

    onAuthorized(session);
  });
}

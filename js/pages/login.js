import { initAppShell } from '../app.js';
import {
  loginWithEmail,
  requestPasswordReset,
  hasAdminClaim,
  logoutUser,
  mapAuthError
} from '../firebase/auth.js';
import { getUserProfile } from '../services/user-service.js';
import { getDashboardPathForRole } from '../utils/guards.js';
import { validateEmail, isRequired } from '../utils/validation.js';
import { showToast } from '../components/toast.js';
import { icon } from '../components/icons.js';
import { escapeHtml } from '../utils/formatters.js';

let isSubmitting = false;

const params = new URLSearchParams(window.location.search);
const nextParam = params.get('next');
const alertBox = document.getElementById('login-alert');

function isSafeInternalNext(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.includes('login.html');
}

if (params.get('disabled') === '1') {
  alertBox.innerHTML = '<div><strong>Account Inactive:</strong> Your account has been deactivated by an administrator.</div>';
  alertBox.classList.remove('hidden');
} else if (params.get('incomplete') === '1') {
  alertBox.innerHTML = '<div><strong>Profile Incomplete:</strong> No profile record was found for that account. Please register again.</div>';
  alertBox.classList.remove('hidden');
}

initAppShell({
  async onSession(session) {
    if (session.user && !isSubmitting) {
      if (session.profile && session.profile.isActive === false) return;
      if (!session.profile && !session.isAdmin) {
        await logoutUser();
        alertBox.innerHTML = '<div><strong>Profile Incomplete:</strong> Account profile record not found. Please register again.</div>';
        alertBox.classList.remove('hidden');
        return;
      }
      const target = isSafeInternalNext(nextParam)
        ? nextParam
        : getDashboardPathForRole(session.profile?.role, session.isAdmin);
      window.location.replace(target);
    }
  }
});

const loginForm = document.getElementById('login-form');
const submitBtn = document.getElementById('login-submit-btn');
const passwordInput = document.getElementById('password');
const toggleBtn = document.getElementById('toggle-password-btn');

toggleBtn.innerHTML = icon('eye', 18);
toggleBtn.addEventListener('click', () => {
  const showing = passwordInput.type === 'text';
  passwordInput.type = showing ? 'password' : 'text';
  toggleBtn.innerHTML = icon(showing ? 'eye' : 'eyeOff', 18);
});

const resetForm = document.getElementById('reset-form');
const forgotToggle = document.getElementById('forgot-password-toggle');
const resetCancel = document.getElementById('reset-cancel-btn');
const resetSubmit = document.getElementById('reset-submit-btn');
const resetEmailInput = document.getElementById('resetEmail');
const resetEmailError = document.getElementById('reset-email-error');

forgotToggle.addEventListener('click', () => {
  resetForm.classList.toggle('hidden');
  if (!resetForm.classList.contains('hidden') && loginForm.email.value) {
    resetEmailInput.value = loginForm.email.value;
  }
});

resetCancel.addEventListener('click', () => {
  resetForm.classList.add('hidden');
  resetEmailError.textContent = '';
});

function clearLoginErrors() {
  alertBox.classList.add('hidden');
  loginForm.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
  });
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (isSubmitting) return;
  clearLoginErrors();

  const email = loginForm.email.value.trim();
  const password = loginForm.password.value;

  let hasError = false;
  const emailErr = validateEmail(email);
  if (emailErr) {
    loginForm.querySelector('[data-error-for="email"]').textContent = emailErr;
    hasError = true;
  }
  if (!isRequired(password)) {
    loginForm.querySelector('[data-error-for="password"]').textContent = 'Password is required.';
    hasError = true;
  }
  if (hasError) return;

  isSubmitting = true;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Signing in...';

  try {
    const user = await loginWithEmail(email, password);
    const [profile, isAdmin] = await Promise.all([
      getUserProfile(user.uid),
      hasAdminClaim(user, true)
    ]);

    if (profile && profile.isActive === false) {
      await logoutUser();
      throw new Error('This account has been deactivated by an administrator.');
    }

    if (!profile && !isAdmin) {
      await logoutUser();
      throw new Error('Account profile record not found. Please register again.');
    }

    showToast('Signed in successfully.', 'success');
    const target = isSafeInternalNext(nextParam)
      ? nextParam
      : getDashboardPathForRole(profile?.role, isAdmin);
    window.location.replace(target);
  } catch (error) {
    const msg = error?.code?.startsWith('auth/') ? mapAuthError(error) : error.message;
    alertBox.innerHTML = `<div><strong>Sign-in Failed:</strong> ${escapeHtml(msg)}</div>`;
    alertBox.classList.remove('hidden');
    showToast(msg, 'error');
    isSubmitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign In';
  }
});

resetForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  resetEmailError.textContent = '';
  const email = resetEmailInput.value.trim();
  const err = validateEmail(email);
  if (err) {
    resetEmailError.textContent = err;
    return;
  }

  resetSubmit.disabled = true;
  resetSubmit.textContent = 'Sending...';
  try {
    await requestPasswordReset(email);
    showToast('Password reset email sent. Check your inbox.', 'success');
    resetForm.classList.add('hidden');
  } catch (error) {
    const msg = mapAuthError(error);
    resetEmailError.textContent = msg;
    showToast(msg, 'error');
  } finally {
    resetSubmit.disabled = false;
    resetSubmit.textContent = 'Send Reset Link';
  }
});

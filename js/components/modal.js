import { escapeHtml } from '../utils/formatters.js';

/**
 * Displays an accessible confirmation dialog and resolves to true/false.
 */
export function confirmDialog({
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = false
}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'confirm-modal-title');

    backdrop.innerHTML = `
      <div class="modal-dialog">
        <h3 id="confirm-modal-title">${escapeHtml(title)}</h3>
        <p class="text-secondary mt-1">${escapeHtml(message)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" data-modal-cancel>${escapeHtml(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-primary' : 'btn-teal'}" data-modal-confirm>${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      document.removeEventListener('keydown', onKeyDown);
      backdrop.remove();
      resolve(result);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') cleanup(false);
    };

    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup(false);
    });
    backdrop.querySelector('[data-modal-cancel]').addEventListener('click', () => cleanup(false));
    backdrop.querySelector('[data-modal-confirm]').addEventListener('click', () => cleanup(true));

    document.body.appendChild(backdrop);
    backdrop.querySelector('[data-modal-confirm]').focus();
  });
}

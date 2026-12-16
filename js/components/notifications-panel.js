import { listUserNotifications, markNotificationRead } from '../services/notification-service.js';
import { escapeHtml, formatDateTime } from '../utils/formatters.js';
import { icon } from './icons.js';

/**
 * Renders an in-app notification feed into a dashboard card container.
 */
export async function renderNotificationsPanel(containerEl, uid) {
  if (!containerEl || !uid) return;

  containerEl.innerHTML = '<p class="form-hint">Loading notifications...</p>';
  try {
    const items = await listUserNotifications(uid, 20);
    const unreadCount = items.filter((n) => !n.read).length;

    if (items.length === 0) {
      containerEl.innerHTML = `
        <div class="empty-state" style="padding: 1.5rem 1rem;">
          <p style="margin-bottom: 0;">No notifications yet.</p>
        </div>
      `;
      return;
    }

    containerEl.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem;">
        <span class="badge ${unreadCount > 0 ? 'badge-danger' : 'badge-neutral'}">
          ${icon('bell', 13)} ${unreadCount} Unread
        </span>
      </div>
      <div class="notification-list">
        ${items
          .map(
            (item) => `
            <div class="notification-item ${item.read ? '' : 'unread'}" data-notif-id="${escapeHtml(item.id)}">
              <div>
                <strong style="font-size: 0.9rem;">${escapeHtml(item.title)}</strong>
                <p class="text-secondary" style="font-size: 0.85rem; margin: 0.2rem 0;">${escapeHtml(
                  item.message
                )}</p>
                <span class="form-hint">${escapeHtml(formatDateTime(item.createdAt))}</span>
              </div>
              ${
                item.read
                  ? '<span class="badge badge-neutral">Read</span>'
                  : '<button type="button" class="btn btn-outline btn-sm" data-mark-read>Mark read</button>'
              }
            </div>
          `
          )
          .join('')}
      </div>
    `;

    items.forEach((item) => {
      if (item.read) return;
      const btn = containerEl.querySelector(`[data-notif-id="${item.id}"] [data-mark-read]`);
      btn?.addEventListener('click', async () => {
        btn.disabled = true;
        await markNotificationRead(item.id);
        await renderNotificationsPanel(containerEl, uid);
      });
    });
  } catch (error) {
    containerEl.innerHTML = `<p class="form-hint text-crimson">Unable to load notifications: ${escapeHtml(
      error.message
    )}</p>`;
  }
}

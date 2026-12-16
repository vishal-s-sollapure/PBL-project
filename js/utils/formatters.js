/**
 * Formatting and Safe Display Helpers
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatAvailabilityLabel(availability) {
  const map = {
    available: 'Available',
    temporarily_unavailable: 'Temporarily Unavailable',
    not_donating: 'Not Currently Donating',
    busy: 'Currently Busy',
    unavailable: 'Unavailable'
  };
  return map[availability] || 'Unknown';
}

export function getAvailabilityBadgeClass(availability) {
  if (availability === 'available') return 'badge-success';
  if (availability === 'temporarily_unavailable' || availability === 'busy') return 'badge-warning';
  return 'badge-neutral';
}

export function formatUrgencyLabel(urgency) {
  const map = {
    normal: 'Normal',
    urgent: 'Urgent',
    critical: 'Critical'
  };
  return map[urgency] || 'Normal';
}

export function getUrgencyBadgeClass(urgency) {
  if (urgency === 'critical') return 'badge-danger';
  if (urgency === 'urgent') return 'badge-warning';
  return 'badge-neutral';
}

export function formatRequestStatusLabel(status) {
  const map = {
    open: 'Open',
    in_progress: 'In Progress',
    fulfilled: 'Fulfilled',
    cancelled: 'Cancelled'
  };
  return map[status] || status;
}

export function getRequestStatusBadgeClass(status) {
  if (status === 'fulfilled') return 'badge-success';
  if (status === 'in_progress') return 'badge-teal';
  if (status === 'cancelled') return 'badge-neutral';
  return 'badge-warning';
}

export function formatRoleLabel(role) {
  const map = {
    donor: 'Blood Donor',
    requester: 'Blood Requester',
    volunteer: 'Emergency Volunteer',
    admin: 'Administrator'
  };
  return map[role] || 'Member';
}

export function formatTaskTypeLabel(taskType) {
  const map = {
    donor_coordination: 'Donor Coordination',
    hospital_coordination: 'Hospital Coordination',
    community_support: 'Community Support',
    request_follow_up: 'Request Follow-up'
  };
  return map[taskType] || taskType;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function maskIndianPhone(phone) {
  const clean = String(phone ?? '');
  if (clean.length !== 10) return 'Protected';
  return `${clean.slice(0, 2)}XXXXXX${clean.slice(8)}`;
}

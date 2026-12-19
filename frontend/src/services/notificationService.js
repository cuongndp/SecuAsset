import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';
import { invalidateClientCache } from './clientCache';

const API_BASE = '/api/notifications';

function toDateTimeDisplay(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN');
}

export function mapNotification(item) {
  return {
    id: item.notificationId,
    title: item.title,
    message: item.message,
    type: item.type || 'info',
    read: Boolean(item.isRead),
    time: toDateTimeDisplay(item.createdAt),
  };
}

export async function getNotificationsApi({ limit = 20 } = {}) {
  const response = await authorizedFetch(`${API_BASE}?limit=${limit}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách thông báo.');
  const payload = json.data || {};
  return {
    unreadCount: payload.unreadCount ?? 0,
    items: (payload.items || []).map(mapNotification),
  };
}

export async function markNotificationReadApi(id) {
  const response = await authorizedFetch(`${API_BASE}/${id}/read`, {
    method: 'PATCH',
  });
  const json = await parseApiJson(response, 'Không thể đánh dấu đã đọc thông báo.');
  invalidateClientCache('dashboard:employee');
  return Boolean(json.data);
}

export async function markAllNotificationsReadApi() {
  const response = await authorizedFetch(`${API_BASE}/read-all`, {
    method: 'POST',
  });
  const json = await parseApiJson(response, 'Không thể đánh dấu đã đọc thông báo.');
  invalidateClientCache('dashboard:employee');
  return json.data ?? 0;
}

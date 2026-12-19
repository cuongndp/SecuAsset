import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';
import { mapAsset } from './assetService';
import { cachedFetch, invalidateClientCache } from './clientCache';
import { mapMaintenance } from './maintenanceService';

const API_BASE = '/api/employee';

function toDateTimeDisplay(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN');
}

export async function getEmployeeDashboardApi({ force = false } = {}) {
  return cachedFetch(
    'dashboard:employee',
    async () => {
      const response = await authorizedFetch(`${API_BASE}/dashboard`);
      const json = await parseApiJson(response, 'Không thể tải dữ liệu tổng quan cá nhân.');
      const payload = json.data || {};
      return {
        totalMyAssets: payload.totalMyAssets ?? 0,
        inUseCount: payload.inUseCount ?? 0,
        pendingConfirmCount: payload.pendingConfirmCount ?? 0,
        processingRequestCount: payload.processingRequestCount ?? 0,
        completedRequestCount: payload.completedRequestCount ?? 0,
        recentAssets: (payload.recentAssets || []).map(mapAsset),
        upcomingMaintenances: (payload.upcomingMaintenances || []).map(mapMaintenance),
        notifications: (payload.notifications || []).map((n) => ({
          id: n.notificationId,
          title: n.title,
          message: n.message,
          type: n.type || 'info',
          read: Boolean(n.isRead),
          time: toDateTimeDisplay(n.createdAt),
        })),
      };
    },
    { ttlMs: 15_000, force }
  );
}

export async function getEmployeeAssetsApi({ search = '', status = 'ALL' } = {}) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  if (status && status !== 'ALL') params.set('statusCode', status);

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}/assets${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách tài sản của bạn.');
  return (json.data || []).map(mapAsset);
}

export async function getEmployeeAssetByIdApi(id) {
  const response = await authorizedFetch(`${API_BASE}/assets/${id}`);
  const json = await parseApiJson(response, 'Không thể tải thông tin chi tiết thiết bị.');
  return mapAsset(json.data);
}

export async function confirmEmployeeHandoverApi(assetId) {
  const response = await authorizedFetch(`${API_BASE}/assets/${assetId}/confirm-handover`, {
    method: 'POST',
  });
  const json = await parseApiJson(response, 'Không thể xác nhận nhận bàn giao thiết bị.');
  invalidateClientCache('dashboard:employee');
  return { item: mapAsset(json.data), message: json.message };
}

export async function requestEmployeeReturnApi(assetId, reason) {
  const response = await authorizedFetch(`${API_BASE}/assets/${assetId}/request-return`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason: String(reason || '').trim() }),
  });
  const json = await parseApiJson(response, 'Không thể gửi đề nghị trả thiết bị.');
  invalidateClientCache('dashboard:employee');
  return { item: mapAsset(json.data), message: json.message };
}

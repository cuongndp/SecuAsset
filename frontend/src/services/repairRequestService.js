import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';
import { invalidateClientCache } from './clientCache';

const API_BASE = '/api/repair-requests';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapRepairRequest(item) {
  const imageUrl = item.imageUrl || '';
  return {
    id: item.requestId,
    requestId: item.requestId,
    code: item.requestCode,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    requesterId: item.requesterId,
    requesterName: item.requesterName || '—',
    requesterEmail: item.requesterEmail || '',
    requestType: item.requestType || 'DAMAGE',
    issueType: item.issueType || '',
    priority: item.priority || 'MEDIUM',
    description: item.description || '',
    imageUrl,
    imageName: imageUrl ? imageUrl.split('/').pop() : '',
    status: item.status || 'PENDING',
    managerId: item.managerId ?? null,
    managerName: item.managerName || '',
    managerNote: item.managerNote || '',
    resolution: item.resolution || '',
    cost: item.cost ?? 0,
    createdAt: toDateInput(item.createdAt),
    updatedAt: item.updatedAt || null,
  };
}

export async function getRepairRequestsApi({ search = '', status = 'ALL' } = {}) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  if (status && status !== 'ALL') params.set('status', status);

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách yêu cầu sửa chữa.');
  return (json.data || []).map(mapRepairRequest);
}

export async function createRepairRequestApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assetId: Number(payload.assetId),
      requestType: payload.requestType || 'DAMAGE',
      issueType: String(payload.issueType || '').trim(),
      priority: payload.priority || 'MEDIUM',
      description: String(payload.description || '').trim(),
      imageUrl: payload.imageUrl || null,
    }),
  });
  const json = await parseApiJson(response, 'Không thể gửi phiếu yêu cầu sửa chữa.');
  invalidateClientCache('dashboard:employee');
  invalidateClientCache('dashboard:manager');
  return mapRepairRequest(json.data);
}

export async function updateRepairRequestStatusApi(id, payload) {
  const response = await authorizedFetch(`${API_BASE}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: payload.status,
      managerNote: payload.managerNote?.trim() || null,
      resolution: payload.resolution?.trim() || null,
      cost: payload.cost !== undefined ? Number(payload.cost) || 0 : null,
    }),
  });
  const json = await parseApiJson(response, 'Không thể cập nhật trạng thái phiếu yêu cầu.');
  invalidateClientCache('dashboard:employee');
  invalidateClientCache('dashboard:manager');
  return mapRepairRequest(json.data);
}

import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/returns';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapReturn(item) {
  return {
    id: item.returnId,
    returnId: item.returnId,
    code: item.returnCode,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    previousUserId: item.previousUserId ?? null,
    returnedBy: item.previousUserName || '—',
    processedById: item.processedById,
    processedByName: item.processedByName || '',
    returnLocationId: item.returnLocationId ?? null,
    returnLocationName: item.returnLocationName || '',
    returnDate: toDateInput(item.returnDate),
    conditionAfterReturn: item.conditionAfterReturn || 'IN_STOCK',
    reason: item.reason || '',
  };
}

export async function getReturnsApi(search = '') {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải lịch sử thu hồi tài sản.');
  return (json.data || []).map(mapReturn);
}

export async function createReturnApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assetId: Number(payload.assetId),
      conditionAfterReturn: payload.conditionAfterReturn || 'IN_STOCK',
      returnLocationId: payload.locationId ? Number(payload.locationId) : null,
      reason: String(payload.reason || '').trim(),
    }),
  });
  const json = await parseApiJson(response, 'Không thể lập phiếu thu hồi tài sản.');
  return mapReturn(json.data);
}

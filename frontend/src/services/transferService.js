import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/transfers';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapTransfer(item) {
  return {
    id: item.transferId,
    transferId: item.transferId,
    code: item.transferCode,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    fromLocationId: item.fromLocationId ?? null,
    fromLocationName: item.fromLocationName || '',
    toLocationId: item.toLocationId,
    toLocationName: item.toLocationName || '',
    fromDepartmentId: item.fromDepartmentId ?? null,
    fromDepartmentName: item.fromDepartmentName || '',
    toDepartmentId: item.toDepartmentId ?? null,
    toDepartmentName: item.toDepartmentName || '',
    processedById: item.processedById,
    processedByName: item.processedByName || '',
    transferDate: toDateInput(item.transferDate),
    reason: item.reason || '',
  };
}

export async function getTransfersApi(search = '') {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải lịch sử điều chuyển tài sản.');
  return (json.data || []).map(mapTransfer);
}

export async function createTransferApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assetId: Number(payload.assetId),
      toLocationId: Number(payload.toLocationId),
      toDepartmentId: payload.toDepartmentId ? Number(payload.toDepartmentId) : null,
      reason: String(payload.reason || '').trim(),
    }),
  });
  const json = await parseApiJson(response, 'Không thể lập lệnh điều chuyển tài sản.');
  return mapTransfer(json.data);
}

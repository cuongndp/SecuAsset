import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';
import { cachedFetch, invalidateClientCache, invalidateClientCacheByPrefix } from './clientCache';
import { getAssetImageByCategory } from '../assets/images/assetImages';

const API_BASE = '/api/assets';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapAsset(a) {
  const fallbackImg = getAssetImageByCategory(a.categoryCode || a.categoryId, a.categoryName || '');
  return {
    id: a.assetId,
    assetId: a.assetId,
    code: a.assetCode,
    name: a.name,
    categoryId: a.categoryId,
    categoryCode: a.categoryCode || '',
    categoryName: a.categoryName || '',
    locationId: a.locationId ?? '',
    locationName: a.locationName || '',
    departmentId: a.departmentId ?? null,
    departmentName: a.departmentName || '',
    assignedUserId: a.assignedUserId ?? null,
    assignedUserName: a.assignedUserName || '',
    status: a.statusCode || 'IN_STOCK',
    statusName: a.statusName || '',
    handoverStatus: a.handoverStatus || null,
    brand: a.brand || '',
    model: a.model || '',
    serialNumber: a.serialNumber || '',
    purchaseDate: toDateInput(a.purchaseDate),
    value: a.purchasePrice ?? 0,
    warrantyExpiry: toDateInput(a.warrantyUntil),
    assignedDate: toDateInput(a.assignedDate),
    imageUrl: a.imageUrl || '',
    image: a.imageUrl || fallbackImg,
    qrValue: a.qrValue || `SECUAM|${a.assetCode}|${a.serialNumber || a.assetCode}`,
    description: a.description || '',
    history: (a.histories || []).map((h) => ({
      id: h.historyId,
      eventType: h.eventType,
      date: toDateInput(h.changedAt),
      changedAt: h.changedAt,
      note: h.note || h.eventType,
      actor: h.actorName || 'Hệ thống',
    })),
  };
}

function buildPayload(payload) {
  const rawImg = typeof payload.imageUrl === 'string' ? payload.imageUrl : payload.image || '';
  const imageUrl = rawImg && !rawImg.startsWith('data:') ? rawImg : null;

  return {
    assetCode: String(payload.code || payload.assetCode || '').trim().toUpperCase(),
    name: String(payload.name || '').trim(),
    categoryId: Number(payload.categoryId),
    locationId: payload.locationId ? Number(payload.locationId) : null,
    statusCode: payload.status || payload.statusCode || 'IN_STOCK',
    brand: payload.brand?.trim() || null,
    model: payload.model?.trim() || null,
    serialNumber: payload.serialNumber?.trim() || null,
    purchaseDate: payload.purchaseDate || null,
    purchasePrice:
      payload.value !== '' && payload.value !== null && payload.value !== undefined
        ? Number(payload.value)
        : 0,
    warrantyUntil: payload.warrantyExpiry || payload.warrantyUntil || null,
    imageUrl,
    description: payload.description?.trim() || null,
  };
}

export async function getAssetsApi({
  search = '',
  categoryId = 'ALL',
  locationId = 'ALL',
  status = 'ALL',
  departmentId = null,
} = {}) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  if (categoryId && categoryId !== 'ALL') params.set('categoryId', String(categoryId));
  if (locationId && locationId !== 'ALL') params.set('locationId', String(locationId));
  if (status && status !== 'ALL') params.set('statusCode', status);
  if (departmentId) params.set('departmentId', String(departmentId));

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách tài sản.');
  return (json.data || []).map(mapAsset);
}

export async function getAssetByIdApi(id) {
  const response = await authorizedFetch(`${API_BASE}/${id}`);
  const json = await parseApiJson(response, 'Không thể tải thông tin chi tiết tài sản.');
  return mapAsset(json.data);
}

export async function createAssetApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildPayload(payload)),
  });
  const json = await parseApiJson(response, 'Không thể thêm tài sản mới.');
  invalidateClientCacheByPrefix('categories:');
  invalidateClientCacheByPrefix('locations:');
  return mapAsset(json.data);
}

export async function updateAssetApi(id, payload) {
  const response = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildPayload(payload)),
  });
  const json = await parseApiJson(response, 'Không thể cập nhật thông tin tài sản.');
  invalidateClientCacheByPrefix('categories:');
  invalidateClientCacheByPrefix('locations:');
  invalidateClientCache(`assets:qr:${id}`);
  return mapAsset(json.data);
}

export async function disposeAssetApi(id) {
  const response = await authorizedFetch(`${API_BASE}/${id}/dispose`, {
    method: 'PATCH',
  });
  const json = await parseApiJson(response, 'Không thể thanh lý / ngừng sử dụng tài sản.');
  invalidateClientCacheByPrefix('categories:');
  invalidateClientCacheByPrefix('locations:');
  return mapAsset(json.data);
}

export async function deleteAssetApi(id) {
  const response = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(response, 'Không thể xóa tài sản.');
  invalidateClientCacheByPrefix('categories:');
  invalidateClientCacheByPrefix('locations:');
  invalidateClientCache(`assets:qr:${id}`);
  return json.data;
}

export async function getAssetQrCodeApi(id, { force = false } = {}) {
  return cachedFetch(
    `assets:qr:${id}`,
    async () => {
      const response = await authorizedFetch(`${API_BASE}/${id}/qrcode`);
      const json = await parseApiJson(response, 'Không thể lấy mã QR của tài sản.');
      return json.data;
    },
    { ttlMs: 30 * 60 * 1000, force }
  );
}

export async function regenerateAssetQrCodeApi(id, reason) {
  const response = await authorizedFetch(`${API_BASE}/${id}/qrcode/regenerate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  const json = await parseApiJson(response, 'Không thể cấp lại mã QR cho tài sản.');
  invalidateClientCache(`assets:qr:${id}`);
  invalidateClientCache(`assets:detail:${id}`);
  invalidateClientCacheByPrefix('assets:list:');
  return json.data;
}

export async function scanQrCodeApi(code) {
  const params = new URLSearchParams({ code: String(code || '').trim() });
  const response = await authorizedFetch(`${API_BASE}/qrcode/scan?${params.toString()}`);
  const json = await parseApiJson(response, 'Không thể tra cứu mã QR.');
  const payload = json.data || {};
  return {
    status: payload.status || 'VALID',
    message: payload.message || json.message || '',
    qrCodeId: payload.qrCodeId ?? null,
    qrValue: payload.qrValue || '',
    isActive: Boolean(payload.isActive),
    issuedAt: payload.issuedAt ? String(payload.issuedAt).slice(0, 10) : '',
    revokeAt: payload.revokeAt ? String(payload.revokeAt).slice(0, 10) : '',
    revokeReason: payload.revokeReason || '',
    canOpenDetail: Boolean(payload.canOpenDetail),
    asset: payload.asset ? mapAsset(payload.asset) : null,
  };
}

import { authorizedFetch } from './authService';
import { cachedFetch, invalidateClientCacheByPrefix } from './clientCache';

const API_BASE = '/api/locations';

async function parseApiJson(response, fallbackMsg) {
  if (response.status === 403) {
    throw new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(fallbackMsg);
  }
  if (!response.ok || !data?.success) {
    if (data?.errors && typeof data.errors === 'object') {
      const firstErr = Object.values(data.errors).flat()[0];
      if (firstErr) throw new Error(String(firstErr));
    }
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
}

function mapLocation(l) {
  return {
    id: l.locationId,
    locationId: l.locationId,
    code: l.code,
    name: l.name,
    building: l.building || '',
    floor: l.floor || '',
    room: l.room || '',
    areaType: l.areaType || 'Khu vực giám sát',
    capacity: l.capacity ?? 20,
    parentId: l.parentId ?? null,
    description: l.description || '',
    status: l.status || 'ACTIVE',
    assetCount: l.assetCount ?? 0,
  };
}

function buildSavePayload(payload) {
  const parentNum = Number(payload.parentId);
  return {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    building: payload.building.trim(),
    floor: payload.floor?.trim() || null,
    room: payload.room?.trim() || null,
    areaType: payload.areaType?.trim() || null,
    capacity: Number(payload.capacity) || 20,
    parentId: Number.isInteger(parentNum) && parentNum > 0 ? parentNum : null,
    description: payload.description?.trim() || null,
    status: payload.status || 'ACTIVE',
  };
}

export async function getLocationsApi({
  search = '',
  areaType = 'ALL',
  status = 'ALL',
  force = false,
} = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (areaType && areaType !== 'ALL') params.set('areaType', areaType);
  if (status && status !== 'ALL') params.set('status', status);

  const qs = params.toString();
  return cachedFetch(
    `locations:list:${qs || 'all'}`,
    async () => {
      const res = await authorizedFetch(qs ? `${API_BASE}?${qs}` : API_BASE);
      const json = await parseApiJson(res, 'Không thể tải danh sách vị trí.');
      return (json.data || []).map(mapLocation);
    },
    { force }
  );
}

export async function getLocationByIdApi(id, { force = false } = {}) {
  return cachedFetch(
    `locations:id:${id}`,
    async () => {
      const res = await authorizedFetch(`${API_BASE}/${id}`);
      const json = await parseApiJson(res, 'Không thể tải chi tiết vị trí.');
      return mapLocation(json.data);
    },
    { force }
  );
}

export async function createLocationApi(payload) {
  const res = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSavePayload(payload)),
  });
  const json = await parseApiJson(res, 'Không thể thêm vị trí mới.');
  invalidateClientCacheByPrefix('locations:');
  return { item: mapLocation(json.data), message: json.message };
}

export async function updateLocationApi(id, payload) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSavePayload(payload)),
  });
  const json = await parseApiJson(res, 'Không thể cập nhật vị trí.');
  invalidateClientCacheByPrefix('locations:');
  return { item: mapLocation(json.data), message: json.message };
}

export async function deleteLocationApi(id) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(res, 'Không thể xóa vị trí.');
  invalidateClientCacheByPrefix('locations:');
  return json.message;
}

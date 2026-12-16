import { authorizedFetch } from './authService';
import { cachedFetch, invalidateClientCacheByPrefix } from './clientCache';

const API_BASE = '/api/departments';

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

function mapDepartment(d) {
  return {
    id: d.departmentId,
    departmentId: d.departmentId,
    code: d.code,
    name: d.name,
    managerName: d.managerName || '',
    phone: d.phone || '',
    location: d.location || '',
    description: d.description || '',
    status: d.status || 'ACTIVE',
    memberCount: d.memberCount ?? 0,
  };
}

export async function getDepartmentsApi({ search = '', status = 'ALL', force = false } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (status && status !== 'ALL') params.set('status', status);

  const qs = params.toString();
  return cachedFetch(
    `departments:list:${qs || 'all'}`,
    async () => {
      const res = await authorizedFetch(qs ? `${API_BASE}?${qs}` : API_BASE);
      const json = await parseApiJson(res, 'Không thể tải danh sách phòng ban.');
      return (json.data || []).map(mapDepartment);
    },
    { force }
  );
}

export async function getDepartmentMembersApi(departmentId) {
  const res = await authorizedFetch(`${API_BASE}/${departmentId}/users`);
  const json = await parseApiJson(res, 'Không thể tải danh sách nhân sự phòng ban.');
  return (json.data || []).map((m) => ({
    id: m.userId,
    userId: m.userId,
    employeeCode: m.employeeCode || `NV-${String(m.userId).padStart(3, '0')}`,
    username: m.username,
    fullName: m.fullName,
    email: m.email || `${m.username}@secuam.com`,
    position: m.position || '',
    role: m.role,
    status: m.status || 'ACTIVE',
  }));
}

export async function createDepartmentApi(payload) {
  const res = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      managerName: payload.managerName?.trim() || null,
      phone: payload.phone?.trim() || null,
      location: payload.location?.trim() || null,
      description: payload.description?.trim() || null,
      status: payload.status || 'ACTIVE',
    }),
  });
  const json = await parseApiJson(res, 'Không thể thêm phòng ban mới.');
  invalidateClientCacheByPrefix('departments:');
  return { item: mapDepartment(json.data), message: json.message };
}

export async function updateDepartmentApi(id, payload) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
      managerName: payload.managerName?.trim() || null,
      phone: payload.phone?.trim() || null,
      location: payload.location?.trim() || null,
      description: payload.description?.trim() || null,
      status: payload.status || 'ACTIVE',
    }),
  });
  const json = await parseApiJson(res, 'Không thể cập nhật phòng ban.');
  invalidateClientCacheByPrefix('departments:');
  return { item: mapDepartment(json.data), message: json.message };
}

export async function deleteDepartmentApi(id) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(res, 'Không thể xóa phòng ban.');
  invalidateClientCacheByPrefix('departments:');
  return json.message;
}

export async function getManagerOptionsApi({ force = false } = {}) {
  return cachedFetch(
    'departments:manager-options',
    async () => {
      const res = await authorizedFetch(`${API_BASE}/manager-options`);
      const json = await parseApiJson(res, 'Không thể tải danh sách nhân sự.');
      return json.data || [];
    },
    { force }
  );
}

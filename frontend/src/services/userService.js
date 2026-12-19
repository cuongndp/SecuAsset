import { authorizedFetch } from './authService';
import { invalidateClientCacheByPrefix } from './clientCache';

const API_BASE = '/api/users';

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

function formatLastLogin(value) {
  if (!value) return 'Chưa đăng nhập';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function mapUser(u) {
  return {
    id: u.userId,
    userId: u.userId,
    employeeCode: u.employeeCode || '',
    username: u.username,
    fullName: u.fullName,
    email: u.email || '',
    phone: u.phone || '',
    position: u.position || '',
    role: u.role,
    roleName: u.roleName || '',
    departmentId: u.departmentId ?? null,
    departmentName: u.departmentName || '',
    status: u.status || 'ACTIVE',
    failedLoginCount: u.failedLoginCount ?? 0,
    lastLoginAt: u.lastLoginAt || null,
    lastLogin: formatLastLogin(u.lastLoginAt),
    createdAt: u.createdAt || null,
  };
}

function parseDepartmentId(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function getUsersApi({ search = '', role = 'ALL', status = 'ALL', departmentId } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (role && role !== 'ALL') params.set('role', role);
  if (status && status !== 'ALL') params.set('status', status);
  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    params.set('departmentId', String(departmentId));
  }

  const qs = params.toString();
  const res = await authorizedFetch(qs ? `${API_BASE}?${qs}` : API_BASE);
  const json = await parseApiJson(res, 'Không thể tải danh sách tài khoản.');
  return (json.data || []).map(mapUser);
}

export async function getUserByIdApi(id) {
  const res = await authorizedFetch(`${API_BASE}/${id}`);
  const json = await parseApiJson(res, 'Không thể tải chi tiết tài khoản.');
  return mapUser(json.data);
}

export async function createUserApi(payload) {
  const res = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: payload.username.trim(),
      password: payload.password,
      confirmPassword: payload.confirmPassword,
      fullName: payload.fullName.trim(),
      employeeCode: payload.employeeCode?.trim() || null,
      role: payload.role,
      departmentId: parseDepartmentId(payload.departmentId),
      position: payload.position?.trim() || null,
      email: payload.email?.trim() || null,
      phone: payload.phone?.trim() || null,
      status: payload.status || 'ACTIVE',
    }),
  });
  const json = await parseApiJson(res, 'Không thể tạo tài khoản mới.');
  invalidateClientCacheByPrefix('departments:');
  return { item: mapUser(json.data), message: json.message };
}

export async function updateUserApi(id, payload) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: payload.fullName.trim(),
      employeeCode: payload.employeeCode?.trim() || null,
      role: payload.role,
      departmentId: parseDepartmentId(payload.departmentId),
      position: payload.position?.trim() || null,
      email: payload.email?.trim() || null,
      phone: payload.phone?.trim() || null,
      status: payload.status || 'ACTIVE',
    }),
  });
  const json = await parseApiJson(res, 'Không thể cập nhật tài khoản.');
  invalidateClientCacheByPrefix('departments:');
  return { item: mapUser(json.data), message: json.message };
}

export async function updateUserStatusApi(id, status) {
  const res = await authorizedFetch(`${API_BASE}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const json = await parseApiJson(res, 'Không thể cập nhật trạng thái tài khoản.');
  invalidateClientCacheByPrefix('departments:');
  return { item: mapUser(json.data), message: json.message };
}

export async function deleteUserApi(id) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(res, 'Không thể xóa tài khoản.');
  invalidateClientCacheByPrefix('departments:');
  return json.message;
}

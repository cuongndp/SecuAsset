import { authorizedFetch } from './authService';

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
    lastLoginAt: u.lastLoginAt || null,
    lastLogin: formatLastLogin(u.lastLoginAt),
    createdAt: u.createdAt || null,
  };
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

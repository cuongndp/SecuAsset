import { cachedFetch, clearClientCache, invalidateClientCache } from './clientCache';

const API_BASE = '/api/auth';

let inMemoryAccessToken = null;
let refreshInFlight = null;

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function normalizeRoleCode(roleCode) {
  const code = String(roleCode || '').trim().toUpperCase();
  if (code === 'ADMIN') return 'ADMIN';
  if (code === 'MANAGER' || code === 'ASSET_MANAGER') return 'MANAGER';
  return 'EMPLOYEE';
}

async function parseErrorMessage(response, fallbackMsg) {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && !contentType.includes('application/problem+json')) {
      const text = await response.text();
      return text || fallbackMsg;
    }
    const data = await response.json();
    if (data?.message) return data.message;
    if (data?.Message) return data.Message;
    if (data?.errors && typeof data.errors === 'object') {
      const firstList = Object.values(data.errors).flat();
      if (firstList.length > 0) return String(firstList[0]);
    }
    if (data?.title) return data.title;
    return fallbackMsg;
  } catch {
    return fallbackMsg;
  }
}

export async function loginApi({ username, password }) {
  let response;
  try {
    response = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        username: username.trim(),
        password,
      }),
    });
  } catch {
    throw new Error(
      'Không thể kết nối đến Backend API (/api/auth/login). Hãy kiểm tra Backend đã chạy chưa.'
    );
  }

  if (!response.ok) {
    const msg = await parseErrorMessage(response, 'Tên đăng nhập hoặc mật khẩu không đúng.');
    throw new Error(msg);
  }

  const data = await response.json();
  if (!data?.success) {
    throw new Error(data?.message || 'Đăng nhập thất bại.');
  }

  clearClientCache();
  setAccessToken(data.accessToken);
  return data;
}

export async function refreshApi() {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    let response;
    try {
      response = await fetch(`${API_BASE}/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      throw new Error('Không thể kết nối đến Backend API để làm mới phiên đăng nhập.');
    }

    if (!response.ok) {
      clearClientCache();
      setAccessToken(null);
      const msg = await parseErrorMessage(response, 'Phiên đăng nhập đã hết hạn.');
      throw new Error(msg);
    }

    const data = await response.json();
    if (!data?.success || !data?.accessToken) {
      clearClientCache();
      setAccessToken(null);
      throw new Error(data?.message || 'Không thể làm mới Access Token.');
    }

    setAccessToken(data.accessToken);
    return data;
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

export async function logoutApi(tokenOverride = null) {
  const token = tokenOverride || getAccessToken();
  try {
    await fetch(`${API_BASE}/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    // Luôn dọn phiên ở Frontend ngay cả khi Backend không phản hồi
  } finally {
    clearClientCache();
    setAccessToken(null);
  }
}

/**
 * Fetch wrapper tự động gắn Bearer AccessToken và tự gọi /api/auth/refresh khi gặp 401.
 */
export async function authorizedFetch(url, options = {}) {
  const buildHeaders = (token) => ({
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  let response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: buildHeaders(getAccessToken()),
  });

  if (response.status === 401) {
    const refreshed = await refreshApi();
    response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: buildHeaders(refreshed.accessToken),
    });
  }

  return response;
}

async function parseAuthApiJson(response, fallbackMsg) {
  if (!response.ok) {
    const msg = await parseErrorMessage(response, fallbackMsg);
    throw new Error(msg);
  }
  const data = await response.json();
  if (!data?.success) {
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
}

export async function getMeApi({ force = false } = {}) {
  return cachedFetch(
    'auth:me',
    async () => {
      const res = await authorizedFetch(`${API_BASE}/me`);
      const json = await parseAuthApiJson(res, 'Không thể tải thông tin tài khoản.');
      return json.data;
    },
    { force }
  );
}

export async function updateProfileApi({ fullName, email, phone }) {
  const res = await authorizedFetch(`${API_BASE}/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: fullName.trim(),
      email: email?.trim() || null,
      phone: phone?.trim() || null,
    }),
  });
  const json = await parseAuthApiJson(res, 'Không thể cập nhật thông tin cá nhân.');
  invalidateClientCache('auth:me');
  return { user: json.data, message: json.message };
}

export async function changePasswordApi({ currentPassword, newPassword, confirmPassword }) {
  const res = await authorizedFetch(`${API_BASE}/change-password`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      currentPassword,
      newPassword,
      confirmPassword,
    }),
  });
  const json = await parseAuthApiJson(res, 'Không thể đổi mật khẩu.');
  return json.message;
}

export async function forgotPasswordApi(identifier) {
  let res;
  try {
    res = await fetch(`${API_BASE}/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: identifier.trim() }),
    });
  } catch {
    throw new Error('Không thể kết nối đến Backend API để gửi mã OTP.');
  }
  const json = await parseAuthApiJson(res, 'Không thể gửi mã OTP qua email.');
  return { data: json.data, message: json.message };
}

export async function resetPasswordWithOtpApi({ identifier, otp, newPassword, confirmPassword }) {
  let res;
  try {
    res = await fetch(`${API_BASE}/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: identifier.trim(),
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      }),
    });
  } catch {
    throw new Error('Không thể kết nối đến Backend API để đặt lại mật khẩu.');
  }
  const json = await parseAuthApiJson(res, 'Không thể đặt lại mật khẩu.');
  return json.message;
}

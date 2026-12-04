import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './contexts';
import { mockServices } from '../services/mockServices';
import {
  changePasswordApi,
  getAccessToken,
  getMeApi,
  loginApi,
  logoutApi,
  normalizeRoleCode,
  refreshApi,
  setAccessToken,
  updateProfileApi,
} from '../services/authService';
import { useData } from './useData';
import { getNowTimestamp } from '../utils/formatters';

function mapApiUser(apiUser) {
  if (!apiUser) return null;
  const normalizedRole = normalizeRoleCode(apiUser.roleCode);
  return {
    id: `API-${apiUser.userId}`,
    userId: apiUser.userId,
    employeeCode: apiUser.employeeCode || `NV-${String(apiUser.userId).padStart(3, '0')}`,
    username: apiUser.username,
    fullName: apiUser.fullName || apiUser.username,
    email: apiUser.email || '',
    phone: apiUser.phone || '',
    role: normalizedRole,
    roleCode: apiUser.roleCode,
    roleName: apiUser.roleName,
    departmentId: apiUser.departmentId ?? null,
    departmentName: apiUser.departmentName || '',
    permissions: apiUser.permissions || [],
    status: 'ACTIVE',
    position: apiUser.position || apiUser.roleName || normalizedRole,
  };
}

export function AuthProvider({ children }) {
  const { users, updateUser } = useData();
  const [session, setSession] = useState(() => mockServices.loadSession());
  const [apiUser, setApiUser] = useState(() =>
    session?.mode === 'api' ? session.user || null : null
  );
  const [tokenExpiresAt, setTokenExpiresAt] = useState(null);
  const [isBootstrapping, setIsBootstrapping] = useState(() => session?.mode === 'api');

  const refreshTimerRef = useRef(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const applyApiAuthSuccess = useCallback((data) => {
    const mapped = mapApiUser(data.user);
    const nextSession = {
      mode: 'api',
      userId: mapped.id,
      role: mapped.role,
      user: mapped,
      loggedInAt: getNowTimestamp(),
    };
    mockServices.saveSession(nextSession);
    setSession(nextSession);
    setApiUser(mapped);
    setTokenExpiresAt(data.expiresAt || null);
    return mapped;
  }, []);

  // Tự động cấp lại Access Token từ HttpOnly Refresh Cookie khi F5 tải lại trang
  useEffect(() => {
    if (session?.mode !== 'api') {
      return undefined;
    }

    let cancelled = false;
    refreshApi()
      .then((data) => {
        if (!cancelled) {
          applyApiAuthSuccess(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          mockServices.saveSession(null);
          setSession(null);
          setApiUser(null);
          setTokenExpiresAt(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // Chỉ chạy 1 lần lúc mount nếu trước đó đang đăng nhập bằng API
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tự động làm mới Access Token trước khi hết hạn ~60 giây
  useEffect(() => {
    clearRefreshTimer();
    if (session?.mode !== 'api' || !tokenExpiresAt) return undefined;

    const expiryMs = new Date(tokenExpiresAt).getTime();
    if (Number.isNaN(expiryMs)) return undefined;

    const leadMs = 60 * 1000;
    const delay = Math.max(5 * 1000, expiryMs - Date.now() - leadMs);

    refreshTimerRef.current = setTimeout(async () => {
      try {
        const data = await refreshApi();
        applyApiAuthSuccess(data);
      } catch {
        clearRefreshTimer();
        mockServices.saveSession(null);
        setSession(null);
        setApiUser(null);
        setTokenExpiresAt(null);
      }
    }, delay);

    return clearRefreshTimer;
  }, [session?.mode, tokenExpiresAt, applyApiAuthSuccess, clearRefreshTimer]);

  const currentUser = useMemo(() => {
    if (!session) return null;
    if (session.mode === 'api') {
      return apiUser;
    }
    if (!session.userId) return null;
    const found = users.find((u) => u.id === session.userId);
    if (!found || found.status === 'LOCKED') return null;
    return found;
  }, [session, apiUser, users]);

  const loginWithApi = useCallback(
    async (username, password) => {
      try {
        const data = await loginApi({ username, password });
        const mapped = applyApiAuthSuccess(data);
        return { ok: true, user: mapped, data };
      } catch (err) {
        return { ok: false, message: err?.message || 'Đăng nhập thất bại.' };
      }
    },
    [applyApiAuthSuccess]
  );

  const loginWithMock = useCallback(
    (emailOrUsername, password) => {
      const normalized = emailOrUsername.trim().toLowerCase();
      const matched = users.find(
        (u) =>
          u.email.toLowerCase() === normalized ||
          (u.username && u.username.toLowerCase() === normalized)
      );
      if (!matched) {
        return { ok: false, message: 'Email không tồn tại trong dữ liệu mẫu.' };
      }
      if (matched.password !== password) {
        return { ok: false, message: 'Mật khẩu không chính xác.' };
      }
      if (matched.status === 'LOCKED') {
        return { ok: false, message: 'Tài khoản này đang bị khóa.' };
      }

      setAccessToken(null);
      const nextSession = {
        mode: 'mock',
        userId: matched.id,
        role: matched.role,
        loggedInAt: getNowTimestamp(),
      };
      mockServices.saveSession(nextSession);
      setSession(nextSession);
      setApiUser(null);
      setTokenExpiresAt(null);
      updateUser(matched.id, { lastLogin: getNowTimestamp() }, matched);
      return { ok: true, user: matched };
    },
    [users, updateUser]
  );

  const refreshSession = useCallback(async () => {
    if (session?.mode !== 'api') {
      return { ok: false, message: 'Chỉ hỗ trợ Refresh Token khi đăng nhập bằng Backend API.' };
    }
    try {
      const data = await refreshApi();
      const mapped = applyApiAuthSuccess(data);
      return { ok: true, user: mapped, expiresAt: data.expiresAt };
    } catch (err) {
      clearRefreshTimer();
      mockServices.saveSession(null);
      setSession(null);
      setApiUser(null);
      setTokenExpiresAt(null);
      return { ok: false, message: err?.message || 'Làm mới phiên thất bại.' };
    }
  }, [session?.mode, applyApiAuthSuccess, clearRefreshTimer]);

  const syncCurrentApiUser = useCallback((rawUser) => {
    const mapped = mapApiUser(rawUser);
    if (!mapped) return null;
    setApiUser(mapped);
    setSession((prev) => {
      if (!prev || prev.mode !== 'api') return prev;
      const next = { ...prev, user: mapped, role: mapped.role };
      mockServices.saveSession(next);
      return next;
    });
    return mapped;
  }, []);

  const refreshProfileViaApi = useCallback(async () => {
    if (session?.mode !== 'api') return null;
    const rawUser = await getMeApi();
    return syncCurrentApiUser(rawUser);
  }, [session?.mode, syncCurrentApiUser]);

  const updateProfileViaApi = useCallback(
    async (payload) => {
      const res = await updateProfileApi(payload);
      const mapped = syncCurrentApiUser(res.user);
      return { user: mapped, message: res.message };
    },
    [syncCurrentApiUser]
  );

  const changePasswordViaApi = useCallback(async (payload) => {
    return changePasswordApi(payload);
  }, []);

  const logout = useCallback(async () => {
    clearRefreshTimer();
    const wasApi = session?.mode === 'api';
    const token = getAccessToken();

    mockServices.saveSession(null);
    setSession(null);
    setApiUser(null);
    setTokenExpiresAt(null);

    if (wasApi) {
      await logoutApi(token);
    } else {
      setAccessToken(null);
    }
  }, [session?.mode, clearRefreshTimer]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authMode: session?.mode || 'api',
        isApiSession: session?.mode === 'api',
        tokenExpiresAt,
        isBootstrapping,
        isAuthenticated: Boolean(currentUser),
        loginWithApi,
        loginWithMock,
        login: loginWithMock,
        refreshSession,
        refreshProfileViaApi,
        updateProfileViaApi,
        changePasswordViaApi,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

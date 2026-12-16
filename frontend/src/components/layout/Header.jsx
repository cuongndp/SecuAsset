import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, LogOut, Menu, RefreshCw, RotateCcw, Shield, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { ROLE_META } from '../../utils/formatters';
import { getThemeConfig } from '../../utils/themeConfig';
import { Badge } from '../common/Badge';

export function Header({ pageTitle, onOpenMobileMenu, profilePath, themeCode }) {
  const theme = getThemeConfig(themeCode);
  const { currentUser, isApiSession, tokenExpiresAt, refreshSession, logout } = useAuth();
  const { notifications, markNotificationsRead, resetAllDemoData } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const notifRef = useRef(null);
  const accountRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleNotifications = notifications.filter((n) => {
    const matchRole = !n.targetRoles || n.targetRoles.includes(currentUser?.role);
    const matchUser = !n.targetUserId || n.targetUserId === currentUser?.id;
    return matchRole && matchUser;
  });

  const unreadCount = roleNotifications.filter((n) => !n.read).length;
  const roleMeta = ROLE_META[currentUser?.role] || { label: currentUser?.role, tone: 'blue' };

  const handleLogout = async () => {
    await logout();
    toast.info('Bạn đã đăng xuất khỏi hệ thống SecuAM.');
    navigate('/login');
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    const res = await refreshSession();
    setRefreshing(false);
    if (res.ok) {
      toast.success('Đã cấp lại Access Token mới từ Refresh Token cookie.');
    } else {
      toast.error(res.message);
      navigate('/login');
    }
  };

  const handleResetDemo = () => {
    resetAllDemoData();
    setAccountOpen(false);
    toast.success('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.');
  };

  const initials = (currentUser?.fullName || currentUser?.username || 'U')
    .split(' ')
    .slice(-2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  return (
    <header className={`h-16 border-b px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 transition-colors duration-200 no-print ${theme.header}`}>
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">{pageTitle}</h2>
            <Badge tone={roleMeta.tone} className="hidden sm:inline-flex">
              {roleMeta.label}
            </Badge>
            {isApiSession && (
              <Badge tone="emerald" dot className="hidden md:inline-flex">
                API JWT
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            aria-label="Thông báo"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-sm font-semibold text-slate-900">Thông báo hệ thống</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markNotificationsRead(currentUser?.role, currentUser?.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Đánh dấu đã đọc
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {roleNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">Không có thông báo mới.</div>
                ) : (
                  roleNotifications.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 text-xs transition-colors ${!item.read ? 'bg-blue-50/50' : 'bg-white'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-800">{item.title}</span>
                        {!item.read && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />}
                      </div>
                      <p className="text-slate-600 mt-1 leading-relaxed">{item.message}</p>
                      <span className="text-[11px] text-slate-400 mt-1.5 block">{item.time}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Account Menu */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountOpen((prev) => !prev)}
            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0b1f3a] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-semibold text-slate-900 leading-tight">{currentUser?.fullName}</div>
              <div className="text-[11px] text-slate-500 leading-tight">
                {currentUser?.username || currentUser?.email}
              </div>
            </div>
          </button>

          {accountOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-40">
              <div className="p-4 border-b border-slate-100 bg-slate-50/70">
                <div className="text-sm font-semibold text-slate-900">{currentUser?.fullName}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {currentUser?.username ? `@${currentUser.username}` : currentUser?.email}
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                  <Shield className="w-3 h-3" />
                  Vai trò: {currentUser?.roleName || roleMeta.label}
                </div>
                {isApiSession && tokenExpiresAt && (
                  <div className="mt-2 text-[11px] text-emerald-700">
                    Token hết hạn lúc: {new Date(tokenExpiresAt).toLocaleTimeString('vi-VN')}
                  </div>
                )}
              </div>
              <div className="p-1.5 space-y-0.5">
                {profilePath && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate(profilePath);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-500" />
                    Thông tin tài khoản
                  </button>
                )}
                {isApiSession && (
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={handleManualRefresh}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-blue-700 rounded-lg hover:bg-blue-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    Gia hạn phiên (Refresh Token)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  Khôi phục dữ liệu mẫu
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-600 rounded-lg hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

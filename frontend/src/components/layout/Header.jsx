import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, LogOut, Menu, QrCode, RefreshCw, RotateCcw, Shield, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  getNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../../services/notificationService';
import { ROLE_META } from '../../utils/formatters';
import { getThemeConfig } from '../../utils/themeConfig';
import { Badge } from '../common/Badge';
import { QrScannerModal } from '../common/QrScannerModal';

export function Header({ workspaceTitle, onOpenMobileMenu, profilePath, themeCode }) {
  const theme = getThemeConfig(themeCode);
  const { currentUser, isApiSession, refreshSession, logout } = useAuth();
  const { notifications, markNotificationsRead, resetAllDemoData } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [apiNotifications, setApiNotifications] = useState([]);
  const [apiUnreadCount, setApiUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  const notifRef = useRef(null);
  const accountRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingNotifs(true);
    try {
      const feed = await getNotificationsApi({ limit: 20 });
      setApiNotifications(feed.items);
      setApiUnreadCount(feed.unreadCount);
    } catch {
      // Keep previous notifications silently on background refresh failure
    } finally {
      setLoadingNotifs(false);
    }
  }, [isApiSession]);

  useEffect(() => {
    if (!isApiSession || !currentUser?.id) return undefined;
    const timer = setTimeout(() => {
      loadNotifications();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, currentUser?.id, loadNotifications]);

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

  const displayedNotifications = isApiSession ? apiNotifications : roleNotifications;
  const unreadCount = isApiSession
    ? apiUnreadCount
    : roleNotifications.filter((n) => !n.read).length;
  const roleMeta = ROLE_META[currentUser?.role] || { label: currentUser?.role, tone: 'blue' };

  const handleToggleNotifications = () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen && isApiSession) {
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (!isApiSession) {
      markNotificationsRead(currentUser?.role, currentUser?.id);
      return;
    }
    try {
      await markAllNotificationsReadApi();
      setApiNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setApiUnreadCount(0);
    } catch (err) {
      toast.error(err.message || 'Không thể đánh dấu đã đọc thông báo.');
    }
  };

  const handleNotificationClick = async (item) => {
    if (!isApiSession || item.read) return;
    try {
      await markNotificationReadApi(item.id);
      setApiNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      setApiUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore transient error on single item read mark
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Bạn đã đăng xuất khỏi hệ thống.');
    navigate('/login');
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    const res = await refreshSession();
    setRefreshing(false);
    if (res.ok) {
      toast.success('Đã làm mới phiên làm việc.');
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
    <header className={`h-14 border-b px-4 sm:px-5 flex items-center justify-between gap-4 sticky top-0 z-20 transition-colors duration-200 no-print ${theme.header}`}>
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-1.5 rounded-[3px] text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-800 truncate">{workspaceTitle}</span>
            <Badge tone={roleMeta.tone} className="hidden sm:inline-flex">
              {roleMeta.label}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => setQrScanOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
          title="Quét mã QR từ ảnh, camera hoặc nhập mã"
        >
          <QrCode className="w-3.5 h-3.5 text-blue-700" />
          <span className="hidden sm:inline">Quét QR</span>
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={handleToggleNotifications}
            className="relative p-2 rounded-[3px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
            aria-label="Thông báo"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-[2px] bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-sm border border-slate-200 shadow-lg overflow-hidden z-40">
              <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-semibold text-slate-900">Thông báo</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Đánh dấu đã đọc
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {isApiSession && loadingNotifs && displayedNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">Đang tải thông báo...</div>
                ) : displayedNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">Không có thông báo mới.</div>
                ) : (
                  displayedNotifications.slice(0, 10).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleNotificationClick(item)}
                      className={`p-3 text-xs transition-colors ${
                        !item.read ? 'bg-blue-50/40 cursor-pointer hover:bg-blue-50/70' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-800">{item.title}</span>
                        {!item.read && <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 mt-1" />}
                      </div>
                      <p className="text-slate-600 mt-1 leading-relaxed">{item.message}</p>
                      <span className="text-[11px] text-slate-400 mt-1 block">{item.time}</span>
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
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-[3px] border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-[2px] bg-[#0b1f3a] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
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
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-sm border border-slate-200 shadow-lg overflow-hidden z-40">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                <div className="text-sm font-semibold text-slate-900">{currentUser?.fullName}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {currentUser?.username ? `@${currentUser.username}` : currentUser?.email}
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded-[2px]">
                  <Shield className="w-3 h-3" />
                  {currentUser?.roleName || roleMeta.label}
                </div>
              </div>
              <div className="p-1.5 space-y-0.5">
                {profilePath && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate(profilePath);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-[3px] hover:bg-slate-100 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-500" />
                    Thông tin tài khoản
                  </button>
                )}
                {isApiSession ? (
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={handleManualRefresh}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-[3px] hover:bg-slate-100 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
                    Làm mới phiên
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 rounded-[3px] hover:bg-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-slate-500" />
                    Khôi phục dữ liệu mẫu
                  </button>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-600 rounded-[3px] hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <QrScannerModal isOpen={qrScanOpen} onClose={() => setQrScanOpen(false)} />
    </header>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Package,
  PackageCheck,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getEmployeeDashboardApi } from '../../services/employeeService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { LoadingState } from '../../components/common/LoadingState';
import {
  ASSET_STATUS_META,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeDashboard() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, repairRequests, maintenanceSchedules, locations, notifications } = useData();
  const { toast } = useToast();

  const [apiDashboard, setApiDashboard] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDashboard = useCallback(
    async ({ force = false } = {}) => {
      if (!isApiSession) return;
      setLoading(true);
      try {
        const data = await getEmployeeDashboardApi({ force });
        setApiDashboard(data);
      } catch (err) {
        toast.error(err.message || 'Không thể tải dữ liệu tổng quan cá nhân.');
      } finally {
        setLoading(false);
      }
    },
    [isApiSession, toast]
  );

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadDashboard]);

  const myAssets = useMemo(() => {
    if (isApiSession) return apiDashboard?.recentAssets || [];
    return assets.filter((a) => a.assignedUserId === currentUser?.id);
  }, [isApiSession, apiDashboard, assets, currentUser]);

  const myRequests = useMemo(
    () => (isApiSession ? [] : repairRequests.filter((r) => r.requesterId === currentUser?.id)),
    [isApiSession, repairRequests, currentUser]
  );

  const totalAssetsCount = isApiSession ? apiDashboard?.totalMyAssets ?? 0 : myAssets.length;
  const inUseCount = useMemo(
    () => (isApiSession ? apiDashboard?.inUseCount ?? 0 : myAssets.filter((a) => a.status === 'IN_USE').length),
    [isApiSession, apiDashboard, myAssets]
  );
  const processingReqCount = useMemo(
    () =>
      isApiSession
        ? apiDashboard?.processingRequestCount ?? 0
        : myRequests.filter((r) => ['PENDING', 'APPROVED', 'IN_PROGRESS'].includes(r.status)).length,
    [isApiSession, apiDashboard, myRequests]
  );
  const completedReqCount = useMemo(
    () =>
      isApiSession
        ? apiDashboard?.completedRequestCount ?? 0
        : myRequests.filter((r) => r.status === 'COMPLETED').length,
    [isApiSession, apiDashboard, myRequests]
  );

  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const myAlerts = useMemo(() => {
    const pendingHandover = myAssets.filter((a) => a.handoverStatus === 'PENDING_CONFIRM');
    if (isApiSession) {
      return {
        pendingHandover,
        upcomingMnt: apiDashboard?.upcomingMaintenances || [],
        myNotifs: apiDashboard?.notifications || [],
      };
    }
    const myAssetIds = new Set(myAssets.map((a) => a.id));
    const upcomingMnt = maintenanceSchedules.filter(
      (m) => myAssetIds.has(m.assetId) && m.status !== 'COMPLETED'
    );
    const myNotifs = notifications.filter(
      (n) =>
        (!n.targetRoles || n.targetRoles.includes('EMPLOYEE')) &&
        (!n.targetUserId || n.targetUserId === currentUser?.id)
    );
    return { pendingHandover, upcomingMnt, myNotifs };
  }, [isApiSession, apiDashboard, myAssets, maintenanceSchedules, notifications, currentUser]);

  if (isApiSession && loading && !apiDashboard) {
    return (
      <div className="space-y-5">
        <PageHeader title={`Xin chào, ${currentUser?.fullName || 'Nhân viên'}`} />
        <div className="bg-white rounded-sm border border-slate-200">
          <LoadingState message="Đang tải tổng quan tài sản cá nhân..." />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Xin chào, ${currentUser?.fullName || 'Nhân viên'}`}
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadDashboard({ force: true })}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <Link
              to="/employee/report-damage"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Báo hỏng thiết bị
            </Link>
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <StatCard title="Tài sản đang giữ" value={totalAssetsCount} icon={Package} tone="navy" />
        <StatCard title="Đang sử dụng" value={inUseCount} icon={PackageCheck} tone="blue" />
        <StatCard title="Yêu cầu đang xử lý" value={processingReqCount} icon={Clock} tone="amber" />
        <StatCard title="Đã hoàn thành" value={completedReqCount} icon={CheckCircle2} tone="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Recent Assets */}
        <div className="lg:col-span-7 bg-white rounded-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Tài sản được cấp gần đây</h3>
            <Link
              to="/employee/my-assets"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Xem tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myAssets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Bạn chưa được cấp phát thiết bị nào.</div>
            ) : (
              myAssets.slice(0, 5).map((asset) => {
                const st = ASSET_STATUS_META[asset.status] || ASSET_STATUS_META.IN_USE;
                const hd = asset.handoverStatus ? HANDOVER_STATUS_META[asset.handoverStatus] : null;
                return (
                  <Link
                    key={asset.id}
                    to={`/employee/my-assets/${asset.id}`}
                    className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={asset.image}
                        alt={asset.name}
                        className="w-12 h-9 object-cover rounded border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-slate-900 truncate">{asset.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          <span className="font-mono text-blue-700 font-semibold">{asset.code}</span> •{' '}
                          {asset.locationName || locMap[asset.locationId] || '—'} • {formatDateVN(asset.assignedDate)}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge tone={st.tone} dot>
                        {st.label}
                      </Badge>
                      {hd && <Badge tone={hd.tone}>{hd.label}</Badge>}
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Maintenance & Handover Notifications */}
        <div className="lg:col-span-5 bg-white rounded-sm border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-700" />
              <h3 className="text-sm font-semibold text-slate-900">Thông báo & lịch bảo trì</h3>
            </div>
            <Link
              to="/employee/my-requests"
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Xác nhận
            </Link>
          </div>
          <div className="p-3.5 space-y-2.5">
            {myAlerts.pendingHandover.map((asset) => (
              <div
                key={`hd-${asset.id}`}
                className="p-3.5 rounded-sm bg-amber-50 border border-amber-200 text-xs space-y-1"
              >
                <div className="font-bold text-amber-900">
                  Chờ xác nhận bàn giao: {asset.code}
                </div>
                <p className="text-amber-800">
                  Thiết bị <strong>{asset.name}</strong> đang chờ bạn xác nhận đã nhận bàn giao.
                </p>
                <Link
                  to="/employee/my-requests"
                  className="inline-block mt-1 font-semibold text-blue-700 hover:underline"
                >
                  Đi tới Xác nhận bàn giao →
                </Link>
              </div>
            ))}

            {myAlerts.upcomingMnt.map((mnt) => (
              <div
                key={mnt.id}
                className="p-3.5 rounded-sm bg-blue-50 border border-blue-200 text-xs space-y-1"
              >
                <div className="font-bold text-blue-900">Lịch bảo trì: {mnt.title}</div>
                <p className="text-blue-800">
                  Dự kiến: {formatDateVN(mnt.scheduledDate)} • Kỹ thuật viên: {mnt.technician}
                </p>
              </div>
            ))}

            {myAlerts.myNotifs.slice(0, 4).map((ntf) => (
              <div key={ntf.id} className="p-3 rounded-sm bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold text-slate-900">{ntf.title}</div>
                <p className="text-slate-600 mt-0.5">{ntf.message}</p>
                <span className="text-[11px] text-slate-400 mt-1 block">{ntf.time}</span>
              </div>
            ))}

            {myAlerts.pendingHandover.length === 0 &&
              myAlerts.upcomingMnt.length === 0 &&
              myAlerts.myNotifs.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">
                  Hiện chưa có thông báo hoặc lịch bảo trì nào.
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}

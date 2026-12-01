import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Package,
  PackageCheck,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import {
  ASSET_STATUS_META,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeDashboard() {
  const { currentUser } = useAuth();
  const { assets, repairRequests, maintenanceSchedules, locations, notifications } = useData();

  const myAssets = useMemo(
    () => assets.filter((a) => a.assignedUserId === currentUser?.id),
    [assets, currentUser]
  );

  const myRequests = useMemo(
    () => repairRequests.filter((r) => r.requesterId === currentUser?.id),
    [repairRequests, currentUser]
  );

  const inUseCount = useMemo(
    () => myAssets.filter((a) => a.status === 'IN_USE').length,
    [myAssets]
  );
  const processingReqCount = useMemo(
    () => myRequests.filter((r) => ['PENDING', 'APPROVED', 'IN_PROGRESS'].includes(r.status)).length,
    [myRequests]
  );
  const completedReqCount = useMemo(
    () => myRequests.filter((r) => r.status === 'COMPLETED').length,
    [myRequests]
  );

  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const myAlerts = useMemo(() => {
    const pendingHandover = myAssets.filter((a) => a.handoverStatus === 'PENDING_CONFIRM');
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
  }, [myAssets, maintenanceSchedules, notifications, currentUser]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Xin chào, ${currentUser?.fullName || 'Nhân viên'}`}
        description="Theo dõi thiết bị an ninh được bàn giao, xác nhận nhận tài sản và gửi yêu cầu hỗ trợ kỹ thuật."
        actions={
          <Link
            to="/employee/report-damage"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium shadow-xs"
          >
            <AlertTriangle className="w-4 h-4" />
            Báo hỏng thiết bị
          </Link>
        }
      />

      {/* 4 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Tổng tài sản được cấp"
          value={myAssets.length}
          subtitle="Thiết bị thuộc trách nhiệm quản lý"
          icon={Package}
          tone="navy"
        />
        <StatCard
          title="Tài sản đang sử dụng"
          value={inUseCount}
          subtitle="Đang vận hành bình thường"
          icon={PackageCheck}
          tone="blue"
        />
        <StatCard
          title="Yêu cầu đang xử lý"
          value={processingReqCount}
          subtitle="Chờ tiếp nhận / Đang sửa chữa"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Yêu cầu đã hoàn thành"
          value={completedReqCount}
          subtitle="Đã xử lý và nghiệm thu"
          icon={CheckCircle2}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Assets */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Tài sản được cấp gần đây</h3>
            <Link
              to="/employee/my-assets"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Xem tất cả
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {myAssets.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Bạn chưa được cấp phát thiết bị nào.</div>
            ) : (
              myAssets.slice(0, 5).map((asset) => {
                const st = ASSET_STATUS_META[asset.status] || ASSET_STATUS_META.IN_USE;
                const hd = asset.handoverStatus ? HANDOVER_STATUS_META[asset.handoverStatus] : null;
                return (
                  <Link
                    key={asset.id}
                    to={`/employee/my-assets/${asset.id}`}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-blue-50/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={asset.image}
                        alt={asset.name}
                        className="w-14 h-10 object-cover rounded-lg border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">{asset.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          <span className="font-mono text-blue-700 font-semibold">{asset.code}</span> •{' '}
                          {locMap[asset.locationId] || '—'} • Nhận: {formatDateVN(asset.assignedDate)}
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
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Thông báo bảo trì & bàn giao</h3>
            </div>
            <Link
              to="/employee/my-requests"
              className="text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              Xác nhận ngay
            </Link>
          </div>
          <div className="p-4 space-y-3">
            {myAlerts.pendingHandover.map((asset) => (
              <div
                key={`hd-${asset.id}`}
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-1"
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
                className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-1"
              >
                <div className="font-bold text-blue-900">Lịch bảo trì: {mnt.title}</div>
                <p className="text-blue-800">
                  Dự kiến: {formatDateVN(mnt.scheduledDate)} • Kỹ thuật viên: {mnt.technician}
                </p>
              </div>
            ))}

            {myAlerts.myNotifs.slice(0, 4).map((ntf) => (
              <div key={ntf.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold text-slate-900">{ntf.title}</div>
                <p className="text-slate-600 mt-0.5">{ntf.message}</p>
                <span className="text-[11px] text-slate-400 mt-1 block">{ntf.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

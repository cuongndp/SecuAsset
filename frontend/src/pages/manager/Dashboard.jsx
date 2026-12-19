import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Package,
  RefreshCw,
  Trash2,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getManagerDashboardApi } from '../../services/dashboardService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { LoadingState } from '../../components/common/LoadingState';
import { ASSET_STATUS_META, PRIORITY_META, REQUEST_STATUS_META } from '../../utils/formatters';

const STATUS_COLORS = {
  IN_USE: '#1d4ed8',
  IN_STOCK: '#059669',
  MAINTENANCE: '#d97706',
  BROKEN: '#dc2626',
  DISPOSED: '#64748b',
};

export default function ManagerDashboard() {
  const { isApiSession } = useAuth();
  const { assets, categories, repairRequests, users } = useData();
  const { toast } = useToast();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDashboard = useCallback(async (force = false) => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const data = await getManagerDashboardApi({ force: force === true });
      setDashboardData(data);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải dữ liệu tổng quan tài sản.');
    } finally {
      setLoading(false);
    }
  }, [isApiSession, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadDashboard]);

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const offlineSummary = useMemo(() => {
    const res = { total: assets.length, IN_USE: 0, IN_STOCK: 0, MAINTENANCE: 0, BROKEN: 0, DISPOSED: 0 };
    assets.forEach((a) => {
      if (res[a.status] !== undefined) res[a.status] += 1;
    });
    return {
      counts: res,
      byCategory: categories.map((c) => ({
        name: c.name,
        count: assets.filter((a) => a.categoryId === c.id).length,
      })),
      recentRequests: repairRequests.slice(0, 5).map((req) => {
        const asset = assetMap[req.assetId];
        const requester = userMap[req.requesterId];
        return {
          ...req,
          assetName: asset?.name || req.assetId,
          assetCode: asset?.code || '',
          requesterName: requester?.fullName || 'Nhân viên',
        };
      }),
    };
  }, [assets, categories, repairRequests, assetMap, userMap]);

  const summary = useMemo(() => {
    if (!isApiSession) return offlineSummary;
    if (!dashboardData) {
      return {
        counts: { total: 0, IN_USE: 0, IN_STOCK: 0, MAINTENANCE: 0, BROKEN: 0, DISPOSED: 0 },
        byCategory: [],
        recentRequests: [],
      };
    }
    return {
      counts: {
        total: dashboardData.totalAssets,
        IN_USE: dashboardData.inUseCount,
        IN_STOCK: dashboardData.inStockCount,
        MAINTENANCE: dashboardData.maintenanceCount,
        BROKEN: dashboardData.brokenCount,
        DISPOSED: dashboardData.disposedCount,
      },
      byCategory: dashboardData.byCategory,
      recentRequests: dashboardData.recentRepairRequests,
    };
  }, [isApiSession, dashboardData, offlineSummary]);

  const counts = summary.counts;
  const categoryChartData = summary.byCategory;

  const statusChartData = useMemo(
    () =>
      Object.entries(ASSET_STATUS_META).map(([key, meta]) => ({
        key,
        name: meta.label,
        value: counts[key] || 0,
        color: STATUS_COLORS[key],
      })),
    [counts]
  );

  if (isApiSession && loading && !dashboardData) {
    return <LoadingState message="Đang tải dữ liệu tổng quan tài sản..." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tổng quan tài sản"
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <Link
              to="/manager/assets"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium"
            >
              <Package className="w-3.5 h-3.5" />
              Danh sách tài sản
            </Link>
          </div>
        }
      />

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <StatCard title="Tổng tài sản" value={counts.total} icon={Package} tone="navy" />
        <StatCard title="Đang sử dụng" value={counts.IN_USE} icon={CheckCircle2} tone="blue" />
        <StatCard title="Trong kho" value={counts.IN_STOCK} icon={Warehouse} tone="emerald" />
        <StatCard title="Đang bảo trì" value={counts.MAINTENANCE} icon={Wrench} tone="amber" />
        <StatCard title="Bị hỏng" value={counts.BROKEN} icon={AlertTriangle} tone="red" />
        <StatCard title="Đã thanh lý" value={counts.DISPOSED} icon={Trash2} tone="slate" />
      </div>

      {/* Recent Repair Requests */}
      <div className="bg-white rounded-sm border border-slate-200 overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50/60 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">Yêu cầu sửa chữa gần đây</h3>
          </div>
          <Link
            to="/manager/repair-requests"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
          >
            Xem tất cả
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="px-3 py-2 border-r border-slate-200/70">Mã YC</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Thiết bị</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Người gửi</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Sự cố</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Mức độ</th>
                <th className="px-3 py-2">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/75 text-[12.5px]">
              {summary.recentRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-500">
                    Chưa có yêu cầu sửa chữa nào.
                  </td>
                </tr>
              ) : (
                summary.recentRequests.map((req) => {
                  const stMeta = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.PENDING;
                  const prMeta = PRIORITY_META[req.priority] || PRIORITY_META.MEDIUM;
                  return (
                    <tr key={req.id} className="odd:bg-white even:bg-slate-50/35 hover:bg-blue-50/35 transition-colors">
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-800 border-r border-slate-100">
                        {req.code}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100">
                        <div className="font-medium text-slate-900 leading-snug">{req.assetName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{req.assetCode}</div>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-700 border-r border-slate-100">
                        {req.requesterName}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-700 max-w-xs truncate border-r border-slate-100">
                        {req.issueType}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-100">
                        <Badge tone={prMeta.tone}>{prMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={stMeta.tone} dot>
                          {stMeta.label}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Chart & Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-sm border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Tài sản theo danh mục</h3>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -20, bottom: 20 }}>
                <CartesianGrid vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={44}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val) => [`${val} thiết bị`, 'Số lượng']} />
                <Bar dataKey="count" fill="#1d4ed8" radius={[1, 1, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-sm border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3.5">Tình trạng tài sản</h3>
          <div className="space-y-3">
            {statusChartData.map((s) => {
              const pct = counts.total ? Math.round((s.value / counts.total) * 100) : 0;
              return (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{s.name}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {s.value} <span className="font-normal text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-[1px] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: s.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

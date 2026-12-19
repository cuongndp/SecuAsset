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
import { Activity, ArrowRight, Building2, Lock, RefreshCw, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getAdminDashboardApi } from '../../services/dashboardService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { LoadingState } from '../../components/common/LoadingState';
import { ROLE_META } from '../../utils/formatters';

const ROLE_COLORS = {
  ADMIN: '#0b1f3a',
  MANAGER: '#1d4ed8',
  EMPLOYEE: '#059669',
};

export default function AdminDashboard() {
  const { isApiSession } = useAuth();
  const { users, roles, departments, activityLogs } = useData();
  const { toast } = useToast();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const data = await getAdminDashboardApi();
      setDashboardData(data);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải dữ liệu tổng quan.');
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

  const offlineSummary = useMemo(() => {
    const activeUsers = users.filter((u) => u.status === 'ACTIVE').length;
    const lockedUsers = users.filter((u) => u.status === 'LOCKED').length;
    const activeDepartments = departments.filter((d) => d.status === 'ACTIVE').length;

    const usersByRole = roles.map((r) => ({
      roleCode: r.code,
      roleName: r.name,
      count: users.filter((u) => u.role === r.code).length,
    }));

    const map = new Map();
    activityLogs.forEach((log) => {
      map.set(log.module, (map.get(log.module) || 0) + 1);
    });
    const activityByModule = Array.from(map.entries()).map(([module, count]) => ({ module, count }));

    return {
      totalUsers: users.length,
      activeUsers,
      lockedUsers,
      totalRoles: roles.length,
      totalDepartments: departments.length,
      activeDepartments,
      usersByRole,
      activityByModule,
      recentLogs: activityLogs.slice(0, 6),
    };
  }, [users, roles, departments, activityLogs]);

  const summary = useMemo(() => {
    if (!isApiSession) return offlineSummary;
    if (dashboardData) return dashboardData;
    return {
      totalUsers: 0,
      activeUsers: 0,
      lockedUsers: 0,
      totalRoles: 0,
      totalDepartments: 0,
      activeDepartments: 0,
      usersByRole: [],
      activityByModule: [],
      recentLogs: [],
    };
  }, [isApiSession, dashboardData, offlineSummary]);

  const roleChartData = useMemo(
    () =>
      summary.usersByRole.map((r) => ({
        name: r.roleCode,
        label: r.roleName,
        count: r.count,
        color: ROLE_COLORS[r.roleCode] || '#3b82f6',
      })),
    [summary.usersByRole]
  );

  if (isApiSession && loading && !dashboardData) {
    return <LoadingState message="Đang tải dữ liệu tổng quan quản trị hệ thống..." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tổng quan"
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={loadDashboard}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium"
            >
              <Users className="w-3.5 h-3.5" />
              Quản lý tài khoản
            </Link>
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <StatCard
          title="Tổng tài khoản"
          value={summary.totalUsers}
          subtitle={`${summary.totalRoles} vai trò`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Đang hoạt động"
          value={summary.activeUsers}
          subtitle={`${summary.totalUsers ? Math.round((summary.activeUsers / summary.totalUsers) * 100) : 0}% tổng số`}
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          title="Đã khóa"
          value={summary.lockedUsers}
          subtitle={summary.lockedUsers > 0 ? 'Cần rà soát' : 'Bình thường'}
          icon={Lock}
          tone="red"
        />
        <StatCard
          title="Phòng ban"
          value={summary.totalDepartments}
          subtitle={`${summary.activeDepartments} đang hoạt động`}
          icon={Building2}
          tone="blue"
        />
      </div>

      {/* Recent Activity Logs */}
      <div className="bg-white rounded-sm border border-slate-200 overflow-hidden">
        <div className="px-3.5 py-2.5 bg-slate-50/60 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700" />
            <h3 className="text-sm font-semibold text-slate-900">Hoạt động gần đây</h3>
          </div>
          <Link
            to="/admin/activity-logs"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
          >
            Xem toàn bộ
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="px-3 py-2 border-r border-slate-200/70">Thời gian</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Người thực hiện</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Vai trò</th>
                <th className="px-3 py-2 border-r border-slate-200/70">Thao tác</th>
                <th className="px-3 py-2">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/75 text-[12.5px]">
              {summary.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-xs text-slate-500">
                    Chưa có hoạt động nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                summary.recentLogs.map((log) => (
                  <tr key={log.id} className="odd:bg-white even:bg-slate-50/35 hover:bg-blue-50/35 transition-colors">
                    <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap tabular-nums border-r border-slate-100">
                      {log.timestamp}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      <div className="font-medium text-slate-900 leading-snug">{log.actorName}</div>
                      <div className="text-[11px] text-slate-500">{log.actorEmail}</div>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      <Badge tone={ROLE_META[log.role]?.tone || 'slate'}>{log.role}</Badge>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      <span className="font-mono text-[11px] font-semibold text-slate-800">{log.action}</span>
                      <div className="text-[11px] text-slate-500">{log.module}</div>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-700">{log.target}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Distribution & Module Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-sm border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3.5">Phân bổ tài khoản</h3>
          <div className="space-y-3">
            {roleChartData.map((item) => {
              const pct = summary.totalUsers ? Math.round((item.count / summary.totalUsers) * 100) : 0;
              return (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {item.label} <span className="text-slate-400">({item.name})</span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {item.count} <span className="font-normal text-slate-500">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-[1px] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-sm border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Hoạt động theo phân hệ</h3>
          {summary.activityByModule.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500">
              Chưa có dữ liệu thao tác.
            </div>
          ) : (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.activityByModule} margin={{ top: 8, right: 12, left: -20, bottom: 16 }}>
                  <CartesianGrid vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="module"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-12}
                    textAnchor="end"
                    height={42}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip formatter={(v) => [`${v} lượt`, 'Số thao tác']} />
                  <Bar dataKey="count" fill="#1d4ed8" radius={[1, 1, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

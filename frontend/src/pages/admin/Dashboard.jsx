import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
      toast.error(err?.message || 'Không thể tải dữ liệu tổng quan từ API.');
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
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan Quản trị Hệ thống"
        description="Theo dõi tình trạng tài khoản, cơ cấu phòng ban, phân quyền và nhật ký hoạt động trên toàn hệ thống SecuAM."
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={loadDashboard}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium shadow-xs"
            >
              <Users className="w-4 h-4" />
              Quản lý tài khoản
            </Link>
          </div>
        }
      />

      {/* 4 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Tổng số tài khoản"
          value={summary.totalUsers}
          subtitle={`${summary.totalRoles} vai trò được cấu hình`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Tài khoản đang hoạt động"
          value={summary.activeUsers}
          subtitle={`Chiếm ${summary.totalUsers ? Math.round((summary.activeUsers / summary.totalUsers) * 100) : 0}% tổng tài khoản`}
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          title="Tài khoản bị khóa"
          value={summary.lockedUsers}
          subtitle={summary.lockedUsers > 0 ? 'Cần kiểm tra lại trạng thái' : 'Không có tài khoản bị khóa'}
          icon={Lock}
          tone="red"
        />
        <StatCard
          title="Tổng số phòng ban"
          value={summary.totalDepartments}
          subtitle={`${summary.activeDepartments} phòng ban đang hoạt động`}
          icon={Building2}
          tone="blue"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Thống kê tài khoản theo vai trò</h3>
            <p className="text-xs text-slate-500 mt-0.5">Phân bổ người dùng giữa Admin, Manager và Employee</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={roleChartData}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {roleChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`${value} tài khoản`, 'Số lượng']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 mt-2">
            {roleChartData.map((item) => (
              <div key={item.name} className="flex items-center gap-2 text-xs text-slate-700">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="font-medium">{item.name}:</span>
                <span className="font-bold">{item.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Biểu đồ hoạt động hệ thống theo phân hệ</h3>
            <p className="text-xs text-slate-500 mt-0.5">Tần suất thao tác được ghi nhận trong nhật ký hệ thống</p>
          </div>
          {summary.activityByModule.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500">
              Chưa có dữ liệu thao tác được ghi nhận.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.activityByModule} margin={{ top: 10, right: 16, left: -16, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="module"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip formatter={(v) => [`${v} lượt`, 'Số thao tác']} />
                  <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Logs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Hoạt động gần đây trên hệ thống</h3>
          </div>
          <Link
            to="/admin/activity-logs"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
          >
            Xem toàn bộ nhật ký
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Hành động</th>
                <th className="px-4 py-3">Đối tượng tác động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {summary.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                    Chưa có hoạt động nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                summary.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{log.actorName}</div>
                      <div className="text-xs text-slate-500">{log.actorEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={ROLE_META[log.role]?.tone || 'slate'}>{log.role}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-semibold text-slate-800">{log.action}</span>
                      <div className="text-xs text-slate-500">{log.module}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{log.target}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

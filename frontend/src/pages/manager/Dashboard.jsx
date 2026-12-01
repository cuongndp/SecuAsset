import { useMemo } from 'react';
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
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CheckCircle2,
  Package,
  Trash2,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { useData } from '../../hooks/useData';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { ASSET_STATUS_META, PRIORITY_META, REQUEST_STATUS_META } from '../../utils/formatters';

const STATUS_COLORS = {
  IN_USE: '#1d4ed8',
  IN_STOCK: '#059669',
  MAINTENANCE: '#d97706',
  BROKEN: '#dc2626',
  DISPOSED: '#64748b',
};

export default function ManagerDashboard() {
  const { assets, categories, repairRequests, users } = useData();

  const counts = useMemo(() => {
    const res = { total: assets.length, IN_USE: 0, IN_STOCK: 0, MAINTENANCE: 0, BROKEN: 0, DISPOSED: 0 };
    assets.forEach((a) => {
      if (res[a.status] !== undefined) res[a.status] += 1;
    });
    return res;
  }, [assets]);

  const categoryChartData = useMemo(
    () =>
      categories.map((c) => ({
        name: c.name,
        count: assets.filter((a) => a.categoryId === c.id).length,
      })),
    [categories, assets]
  );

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

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan Quản lý Tài sản"
        description="Theo dõi cơ cấu thiết bị an ninh, trạng thái sử dụng, tồn kho, bảo trì và các yêu cầu sửa chữa mới nhất."
        actions={
          <Link
            to="/manager/assets"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium shadow-xs"
          >
            <Package className="w-4 h-4" />
            Danh sách tài sản
          </Link>
        }
      />

      {/* 6 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Tổng số tài sản" value={counts.total} icon={Package} tone="navy" />
        <StatCard title="Đang sử dụng" value={counts.IN_USE} icon={CheckCircle2} tone="blue" />
        <StatCard title="Trong kho" value={counts.IN_STOCK} icon={Warehouse} tone="emerald" />
        <StatCard title="Đang bảo trì" value={counts.MAINTENANCE} icon={Wrench} tone="amber" />
        <StatCard title="Bị hỏng" value={counts.BROKEN} icon={AlertTriangle} tone="red" />
        <StatCard title="Đã thanh lý" value={counts.DISPOSED} icon={Trash2} tone="slate" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Biểu đồ tài sản theo danh mục</h3>
            <p className="text-xs text-slate-500 mt-0.5">Phân bổ số lượng thiết bị an ninh theo từng nhóm</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 10, right: 16, left: -16, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                  height={55}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(val) => [`${val} thiết bị`, 'Số lượng']} />
                <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Biểu đồ tình trạng tài sản</h3>
            <p className="text-xs text-slate-500 mt-0.5">Tỷ lệ thiết bị đang vận hành, lưu kho, bảo trì và hư hỏng</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {statusChartData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => [`${val} thiết bị`, 'Số lượng']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-2">
            {statusChartData.map((s) => (
              <div key={s.key} className="flex items-center gap-1.5 text-xs text-slate-700">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.name}:</span>
                <span className="font-bold">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Repair Requests */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Danh sách yêu cầu sửa chữa gần đây</h3>
          </div>
          <Link
            to="/manager/repair-requests"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
          >
            Xử lý tất cả yêu cầu
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="px-4 py-3">Mã YC</th>
                <th className="px-4 py-3">Thiết bị</th>
                <th className="px-4 py-3">Người gửi</th>
                <th className="px-4 py-3">Sự cố</th>
                <th className="px-4 py-3">Mức độ</th>
                <th className="px-4 py-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {repairRequests.slice(0, 5).map((req) => {
                const asset = assetMap[req.assetId];
                const requester = userMap[req.requesterId];
                const stMeta = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.PENDING;
                const prMeta = PRIORITY_META[req.priority] || PRIORITY_META.MEDIUM;
                return (
                  <tr key={req.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{req.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{asset?.name || req.assetId}</div>
                      <div className="text-xs font-mono text-slate-500">{asset?.code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{requester?.fullName || 'Nhân viên'}</td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-xs truncate">{req.issueType}</td>
                    <td className="px-4 py-3">
                      <Badge tone={prMeta.tone}>{prMeta.label}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={stMeta.tone} dot>
                        {stMeta.label}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

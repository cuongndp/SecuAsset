import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { ASSET_STATUS_META, formatCurrencyVND, formatDateVN } from '../../utils/formatters';
import { exportToExcelCSV, exportToPrintablePDF } from '../../utils/exporters';

export default function ManagerReports() {
  const { assets, categories, locations, maintenanceSchedules, assignments, returns } = useData();
  const { toast } = useToast();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');

  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);
  const locationMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const matchCat = categoryFilter === 'ALL' || a.categoryId === categoryFilter;
      const matchLoc = locationFilter === 'ALL' || a.locationId === locationFilter;
      const matchStart = !startDate || (a.purchaseDate && a.purchaseDate >= startDate);
      const matchEnd = !endDate || (a.purchaseDate && a.purchaseDate <= endDate);
      return matchCat && matchLoc && matchStart && matchEnd;
    });
  }, [assets, categoryFilter, locationFilter, startDate, endDate]);

  const totalValue = useMemo(
    () => filteredAssets.reduce((sum, a) => sum + Number(a.value || 0), 0),
    [filteredAssets]
  );
  const totalMaintenanceCost = useMemo(
    () => maintenanceSchedules.reduce((sum, m) => sum + Number(m.cost || 0), 0),
    [maintenanceSchedules]
  );

  const byCategory = useMemo(
    () =>
      categories.map((c) => ({
        name: c.name,
        count: filteredAssets.filter((a) => a.categoryId === c.id).length,
      })),
    [categories, filteredAssets]
  );

  const byLocation = useMemo(
    () =>
      locations.map((l) => ({
        name: l.code,
        fullName: l.name,
        count: filteredAssets.filter((a) => a.locationId === l.id).length,
      })),
    [locations, filteredAssets]
  );

  const timelineData = useMemo(() => {
    const map = {};
    filteredAssets.forEach((a) => {
      const ym = (a.purchaseDate || '2026-01').slice(0, 7);
      map[ym] = (map[ym] || 0) + 1;
    });
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, count]) => ({ month, count }));
  }, [filteredAssets]);

  const handleExportExcel = () => {
    exportToExcelCSV({
      filename: `Bao-cao-tai-san-SecuAM-${new Date().toISOString().slice(0, 10)}`,
      headers: ['Mã tài sản', 'Tên thiết bị', 'Danh mục', 'Vị trí', 'Ngày mua', 'Giá trị (VND)', 'Tình trạng'],
      rows: filteredAssets.map((a) => [
        a.code,
        a.name,
        categoryMap[a.categoryId] || '',
        locationMap[a.locationId] || '',
        formatDateVN(a.purchaseDate),
        a.value,
        ASSET_STATUS_META[a.status]?.label || a.status,
      ]),
    });
    toast.success('Đã xuất file báo cáo Excel (CSV UTF-8).');
  };

  const handleExportPDF = () => {
    const opened = exportToPrintablePDF({
      title: 'BÁO CÁO THỐNG KÊ TÀI SẢN & THIẾT BỊ AN NINH',
      subtitle: `Phạm vi: ${categoryFilter === 'ALL' ? 'Tất cả danh mục' : categoryMap[categoryFilter]} | ${
        locationFilter === 'ALL' ? 'Tất cả vị trí' : locationMap[locationFilter]
      }`,
      summaryItems: [
        { label: 'Tổng tài sản lọc', value: filteredAssets.length },
        { label: 'Tổng giá trị', value: formatCurrencyVND(totalValue) },
        { label: 'Phiếu bảo trì', value: maintenanceSchedules.length },
        { label: 'Cấp phát / Thu hồi', value: `${assignments.length} / ${returns.length}` },
      ],
      headers: ['Mã tài sản', 'Tên thiết bị', 'Danh mục', 'Vị trí', 'Ngày mua', 'Giá trị', 'Tình trạng'],
      rows: filteredAssets.map((a) => [
        a.code,
        a.name,
        categoryMap[a.categoryId] || '—',
        locationMap[a.locationId] || '—',
        formatDateVN(a.purchaseDate),
        formatCurrencyVND(a.value),
        ASSET_STATUS_META[a.status]?.label || a.status,
      ]),
    });
    if (!opened) {
      toast.warning('Trình duyệt đang chặn cửa sổ in PDF. Vui lòng cho phép pop-up.');
    } else {
      toast.success('Đã tạo bản xem trước PDF để in hoặc lưu file.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo & Thống kê Tài sản"
        description="Phân tích cơ cấu tài sản theo danh mục, vị trí, tình trạng, thời gian, chi phí bảo trì và xuất file Excel/PDF."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Xuất Excel
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0b1f3a] hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              Xuất PDF
            </button>
          </div>
        }
      />

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Từ ngày mua</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Đến ngày mua</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Danh mục</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Vị trí</label>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả vị trí</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        {(startDate || endDate || categoryFilter !== 'ALL' || locationFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              setCategoryFilter('ALL');
              setLocationFilter('ALL');
            }}
            className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Tổng tài sản theo lọc" value={filteredAssets.length} tone="navy" icon={Download} />
        <StatCard title="Tổng giá trị đầu tư" value={formatCurrencyVND(totalValue)} tone="blue" />
        <StatCard
          title="Chi phí bảo trì ghi nhận"
          value={formatCurrencyVND(totalMaintenanceCost)}
          subtitle={`${maintenanceSchedules.length} phiếu bảo trì`}
          tone="amber"
        />
        <StatCard
          title="Cấp phát / Thu hồi"
          value={`${assignments.length} / ${returns.length}`}
          subtitle="Tổng lượt luân chuyển"
          tone="emerald"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">Thống kê tài sản theo danh mục</h3>
          <p className="text-xs text-slate-500 mb-4">Số lượng thiết bị theo nhóm danh mục đã lọc</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">Tài sản tiếp nhận theo thời gian</h3>
          <p className="text-xs text-slate-500 mb-4">Biến động số lượng thiết bị trang bị theo tháng</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 10, right: 16, left: -20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#1d4ed8" fill="#bfdbfe" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Location & Status summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-3">Thống kê theo vị trí lưu trữ</h3>
          <div className="divide-y divide-slate-100 text-sm">
            {byLocation.map((loc) => (
              <div key={loc.name} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-medium text-slate-800">{loc.fullName}</span>
                  <span className="ml-2 text-xs font-mono text-slate-400">({loc.name})</span>
                </div>
                <Badge tone="blue">{loc.count} thiết bị</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-3">Thống kê theo tình trạng thiết bị</h3>
          <div className="divide-y divide-slate-100 text-sm">
            {Object.entries(ASSET_STATUS_META).map(([key, meta]) => {
              const count = filteredAssets.filter((a) => a.status === key).length;
              return (
                <div key={key} className="py-2.5 flex items-center justify-between">
                  <Badge tone={meta.tone} dot>
                    {meta.label}
                  </Badge>
                  <span className="font-bold text-slate-900">{count} tài sản</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

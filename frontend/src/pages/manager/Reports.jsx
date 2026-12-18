import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { Download, FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getCategoriesApi } from '../../services/categoryService';
import { getLocationsApi } from '../../services/locationService';
import { getAssetReportApi } from '../../services/reportService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { LoadingState } from '../../components/common/LoadingState';
import { ASSET_STATUS_META, formatCurrencyVND, formatDateVN } from '../../utils/formatters';
import { exportToExcelCSV, exportToPrintablePDF } from '../../utils/exporters';

export default function ManagerReports() {
  const { isApiSession } = useAuth();
  const { assets, categories, locations, maintenanceSchedules, assignments, returns } = useData();
  const { toast } = useToast();

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');

  const [apiCategories, setApiCategories] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [apiReport, setApiReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    Promise.all([
      getCategoriesApi({ status: 'ALL' }),
      getLocationsApi({ status: 'ALL' }),
    ])
      .then(([cats, locs]) => {
        if (!active) return;
        setApiCategories(cats);
        setApiLocations(locs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const loadApiReport = useCallback(async () => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const data = await getAssetReportApi({
        startDate,
        endDate,
        categoryId: categoryFilter,
        locationId: locationFilter,
      });
      setApiReport(data);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải dữ liệu báo cáo tài sản.');
    } finally {
      setLoading(false);
    }
  }, [isApiSession, startDate, endDate, categoryFilter, locationFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiReport();
    }, 150);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiReport]);

  const categoriesList = isApiSession ? apiCategories : categories;
  const locationsList = isApiSession ? apiLocations : locations;

  const categoryMap = useMemo(
    () => Object.fromEntries(categoriesList.map((c) => [String(c.id), c.name])),
    [categoriesList]
  );
  const locationMap = useMemo(
    () => Object.fromEntries(locationsList.map((l) => [String(l.id), l.name])),
    [locationsList]
  );

  const offlineReport = useMemo(() => {
    const filtered = assets.filter((a) => {
      const matchCat = categoryFilter === 'ALL' || a.categoryId === categoryFilter;
      const matchLoc = locationFilter === 'ALL' || a.locationId === locationFilter;
      const matchStart = !startDate || (a.purchaseDate && a.purchaseDate >= startDate);
      const matchEnd = !endDate || (a.purchaseDate && a.purchaseDate <= endDate);
      return matchCat && matchLoc && matchStart && matchEnd;
    });

    const totalVal = filtered.reduce((sum, a) => sum + Number(a.value || 0), 0);
    const totalMntCost = maintenanceSchedules.reduce((sum, m) => sum + Number(m.cost || 0), 0);

    const byStatusMap = {};
    filtered.forEach((a) => {
      byStatusMap[a.status] = (byStatusMap[a.status] || 0) + 1;
    });

    const timelineMap = {};
    filtered.forEach((a) => {
      const ym = (a.purchaseDate || '2026-01').slice(0, 7);
      timelineMap[ym] = (timelineMap[ym] || 0) + 1;
    });

    return {
      totalFilteredAssets: filtered.length,
      totalValue: totalVal,
      maintenanceScheduleCount: maintenanceSchedules.length,
      totalMaintenanceCost: totalMntCost,
      assignmentCount: assignments.length,
      returnCount: returns.length,
      byCategory: categories.map((c) => ({
        name: c.name,
        count: filtered.filter((a) => a.categoryId === c.id).length,
      })),
      byLocation: locations.map((l) => ({
        name: l.code,
        fullName: l.name,
        count: filtered.filter((a) => a.locationId === l.id).length,
      })),
      byStatus: byStatusMap,
      timeline: Object.entries(timelineMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, count]) => ({ month, count })),
      assets: filtered.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        categoryName: categoryMap[String(a.categoryId)] || '—',
        locationName: locationMap[String(a.locationId)] || '—',
        purchaseDate: a.purchaseDate,
        value: Number(a.value || 0),
        status: a.status,
      })),
    };
  }, [
    assets,
    categories,
    locations,
    maintenanceSchedules,
    assignments,
    returns,
    categoryFilter,
    locationFilter,
    startDate,
    endDate,
    categoryMap,
    locationMap,
  ]);

  const report = isApiSession
    ? apiReport || {
        totalFilteredAssets: 0,
        totalValue: 0,
        maintenanceScheduleCount: 0,
        totalMaintenanceCost: 0,
        assignmentCount: 0,
        returnCount: 0,
        byCategory: [],
        byLocation: [],
        byStatus: {},
        timeline: [],
        assets: [],
      }
    : offlineReport;

  const handleExportExcel = () => {
    exportToExcelCSV({
      filename: `Bao-cao-tai-san-SecuAM-${new Date().toISOString().slice(0, 10)}`,
      headers: ['Mã tài sản', 'Tên thiết bị', 'Danh mục', 'Vị trí', 'Ngày mua', 'Giá trị (VND)', 'Tình trạng'],
      rows: report.assets.map((a) => [
        a.code,
        a.name,
        a.categoryName,
        a.locationName,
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
      subtitle: `Phạm vi: ${categoryFilter === 'ALL' ? 'Tất cả danh mục' : categoryMap[String(categoryFilter)] || 'Danh mục'} | ${
        locationFilter === 'ALL' ? 'Tất cả vị trí' : locationMap[String(locationFilter)] || 'Vị trí'
      }`,
      summaryItems: [
        { label: 'Tổng tài sản lọc', value: report.totalFilteredAssets },
        { label: 'Tổng giá trị', value: formatCurrencyVND(report.totalValue) },
        { label: 'Phiếu bảo trì', value: report.maintenanceScheduleCount },
        { label: 'Cấp phát / Thu hồi', value: `${report.assignmentCount} / ${report.returnCount}` },
      ],
      headers: ['Mã tài sản', 'Tên thiết bị', 'Danh mục', 'Vị trí', 'Ngày mua', 'Giá trị', 'Tình trạng'],
      rows: report.assets.map((a) => [
        a.code,
        a.name,
        a.categoryName,
        a.locationName,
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
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={loadApiReport}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Xuất Excel
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[#0b1f3a] hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Xuất PDF
            </button>
          </div>
        }
      />

      {/* Filters */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Từ ngày mua</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Đến ngày mua</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Danh mục</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
          >
            <option value="ALL">Tất cả danh mục</option>
            {categoriesList.map((c) => (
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
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
          >
            <option value="ALL">Tất cả vị trí</option>
            {locationsList.map((l) => (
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
            className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-sm cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        )}
      </div>

      {isApiSession && loading && !apiReport ? (
        <LoadingState message="Đang tổng hợp dữ liệu báo cáo..." />
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Tổng tài sản theo lọc" value={report.totalFilteredAssets} tone="navy" icon={Download} />
            <StatCard title="Tổng giá trị đầu tư" value={formatCurrencyVND(report.totalValue)} tone="blue" />
            <StatCard
              title="Chi phí bảo trì ghi nhận"
              value={formatCurrencyVND(report.totalMaintenanceCost)}
              subtitle={`${report.maintenanceScheduleCount} phiếu bảo trì`}
              tone="amber"
            />
            <StatCard
              title="Cấp phát / Thu hồi"
              value={`${report.assignmentCount} / ${report.returnCount}`}
              subtitle="Tổng lượt luân chuyển"
              tone="emerald"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Tài sản theo danh mục</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.byCategory} margin={{ top: 8, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-12} textAnchor="end" height={44} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1d4ed8" radius={[1, 1, 0, 0]} maxBarSize={34} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Tiếp nhận theo thời gian</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report.timeline} margin={{ top: 8, right: 16, left: -20, bottom: 8 }}>
                    <CartesianGrid vertical={false} stroke="#e2e8f0" />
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Theo vị trí lưu trữ</h3>
              <div className="divide-y divide-slate-100 text-sm">
                {report.byLocation.map((loc) => (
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

            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Theo tình trạng thiết bị</h3>
              <div className="divide-y divide-slate-100 text-sm">
                {Object.entries(ASSET_STATUS_META).map(([key, meta]) => {
                  const count = report.byStatus[key] || 0;
                  return (
                    <div key={key} className="py-2.5 flex items-center justify-between">
                      <Badge tone={meta.tone} dot>
                        {meta.label}
                      </Badge>
                      <span className="font-semibold text-slate-900 tabular-nums">{count} tài sản</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, RefreshCw, Wrench } from 'lucide-react';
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
import {
  ASSET_STATUS_META,
  formatCurrencyVND,
  formatDateVN,
  MAINTENANCE_STATUS_META,
  REQUEST_STATUS_META,
} from '../../utils/formatters';
import { exportToExcelCSV, exportToPrintablePDF } from '../../utils/exporters';

const MAINTENANCE_TYPE_META = {
  PREVENTIVE: { label: 'Bảo trì định kỳ', tone: 'blue' },
  CORRECTIVE: { label: 'Sửa chữa sự cố', tone: 'amber' },
};

export default function ManagerReports() {
  const { isApiSession } = useAuth();
  const { assets, categories, locations, maintenanceSchedules, repairRequests, assignments, returns } = useData();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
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
    const assetLookup = Object.fromEntries(assets.map((a) => [String(a.id), a]));

    const combinedMntSource = [
      ...maintenanceSchedules.map((m) => ({
        uid: `SCHEDULE-${m.id}`,
        source: 'SCHEDULE',
        code: m.code,
        assetId: m.assetId,
        title: m.title,
        type: m.type || 'PREVENTIVE',
        status: m.status || 'SCHEDULED',
        scheduledDate: m.scheduledDate,
        completedDate: m.completedDate || '',
        technician: m.technician || '—',
        cost: Number(m.cost || 0),
      })),
      ...(repairRequests || [])
        .filter((r) => r.status !== 'REJECTED' && (Number(r.cost || 0) > 0 || r.status === 'COMPLETED'))
        .map((r) => ({
          uid: `REQUEST-${r.id}`,
          source: 'REQUEST',
          code: r.code,
          assetId: r.assetId,
          title: r.resolution ? `${r.issueType} — ${r.resolution}` : r.issueType,
          type: r.requestType === 'MAINTENANCE' ? 'PREVENTIVE' : 'CORRECTIVE',
          status: r.status,
          scheduledDate: r.createdDate || '',
          completedDate: r.status === 'COMPLETED' ? r.updatedDate || r.createdDate || '' : '',
          technician: r.managerName || '—',
          cost: Number(r.cost || 0),
        })),
    ];

    const filteredMnt = combinedMntSource.filter((m) => {
      const asset = assetLookup[String(m.assetId)];
      if (!asset) return false;
      const matchCat = categoryFilter === 'ALL' || asset.categoryId === categoryFilter;
      const matchLoc = locationFilter === 'ALL' || asset.locationId === locationFilter;
      const refDate = m.completedDate || m.scheduledDate || '';
      const matchStart = !startDate || (refDate && refDate >= startDate);
      const matchEnd = !endDate || (refDate && refDate <= endDate);
      return matchCat && matchLoc && matchStart && matchEnd;
    });

    const totalMntCost = filteredMnt.reduce((sum, m) => sum + Number(m.cost || 0), 0);
    const preventiveItems = filteredMnt.filter((m) => m.type === 'PREVENTIVE');
    const correctiveItems = filteredMnt.filter((m) => m.type === 'CORRECTIVE');
    const preventiveCost = preventiveItems.reduce((sum, m) => sum + Number(m.cost || 0), 0);
    const correctiveCost = correctiveItems.reduce((sum, m) => sum + Number(m.cost || 0), 0);
    const completedMaintenanceCost = filteredMnt
      .filter((m) => m.status === 'COMPLETED')
      .reduce((sum, m) => sum + Number(m.cost || 0), 0);

    const mntByMonthMap = {};
    const mntByCatMap = {};
    const mntByAssetMap = {};

    filteredMnt.forEach((m) => {
      const asset = assetLookup[String(m.assetId)];
      const cost = Number(m.cost || 0);
      const ym = (m.completedDate || m.scheduledDate || '2026-01').slice(0, 7);
      if (!mntByMonthMap[ym]) {
        mntByMonthMap[ym] = { month: ym, preventiveCost: 0, correctiveCost: 0, totalCost: 0, count: 0 };
      }
      if (m.type === 'PREVENTIVE') mntByMonthMap[ym].preventiveCost += cost;
      else mntByMonthMap[ym].correctiveCost += cost;
      mntByMonthMap[ym].totalCost += cost;
      mntByMonthMap[ym].count += 1;

      const catId = String(asset?.categoryId || 'other');
      const catName = categoryMap[catId] || 'Khác';
      if (!mntByCatMap[catId]) {
        mntByCatMap[catId] = {
          categoryId: catId,
          name: catName,
          preventiveCost: 0,
          correctiveCost: 0,
          totalCost: 0,
          count: 0,
        };
      }
      if (m.type === 'PREVENTIVE') mntByCatMap[catId].preventiveCost += cost;
      else mntByCatMap[catId].correctiveCost += cost;
      mntByCatMap[catId].totalCost += cost;
      mntByCatMap[catId].count += 1;

      const aid = String(m.assetId);
      if (!mntByAssetMap[aid]) {
        mntByAssetMap[aid] = {
          id: m.assetId,
          code: asset?.code || '—',
          name: asset?.name || '—',
          categoryName: catName,
          totalCost: 0,
          ticketCount: 0,
        };
      }
      mntByAssetMap[aid].totalCost += cost;
      mntByAssetMap[aid].ticketCount += 1;
    });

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
      maintenanceScheduleCount: filteredMnt.length,
      totalMaintenanceCost: totalMntCost,
      preventiveCost,
      preventiveCount: preventiveItems.length,
      correctiveCost,
      correctiveCount: correctiveItems.length,
      completedMaintenanceCost,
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
      maintenanceByMonth: Object.values(mntByMonthMap).sort((a, b) =>
        a.month.localeCompare(b.month)
      ),
      maintenanceByCategory: Object.values(mntByCatMap).sort((a, b) => b.totalCost - a.totalCost),
      topMaintenanceAssets: Object.values(mntByAssetMap)
        .sort((a, b) => b.totalCost - a.totalCost || b.ticketCount - a.ticketCount)
        .slice(0, 8),
      maintenanceItems: filteredMnt.map((m) => {
        const asset = assetLookup[String(m.assetId)];
        return {
          id: m.uid,
          source: m.source,
          code: m.code,
          assetId: m.assetId,
          assetCode: asset?.code || '—',
          assetName: asset?.name || '—',
          categoryName: categoryMap[String(asset?.categoryId)] || '—',
          title: m.title,
          type: m.type || 'PREVENTIVE',
          status: m.status || 'SCHEDULED',
          scheduledDate: m.scheduledDate,
          completedDate: m.completedDate || '',
          technician: m.technician || '—',
          cost: Number(m.cost || 0),
        };
      }),
    };
  }, [
    assets,
    categories,
    locations,
    maintenanceSchedules,
    repairRequests,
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
        preventiveCost: 0,
        preventiveCount: 0,
        correctiveCost: 0,
        correctiveCount: 0,
        completedMaintenanceCost: 0,
        assignmentCount: 0,
        returnCount: 0,
        byCategory: [],
        byLocation: [],
        byStatus: {},
        timeline: [],
        assets: [],
        maintenanceByMonth: [],
        maintenanceByCategory: [],
        topMaintenanceAssets: [],
        maintenanceItems: [],
      }
    : offlineReport;

  const handleExportExcel = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (activeTab === 'maintenance') {
      exportToExcelCSV({
        filename: `Bao-cao-chi-phi-bao-tri-SecuAM-${today}`,
        headers: [
          'Mã phiếu',
          'Mã tài sản',
          'Tên thiết bị',
          'Danh mục',
          'Loại phiếu',
          'Hạng mục',
          'Ngày thực hiện',
          'Kỹ thuật viên',
          'Trạng thái',
          'Chi phí (VND)',
        ],
        rows: report.maintenanceItems.map((m) => [
          m.code,
          m.assetCode,
          m.assetName,
          m.categoryName,
          MAINTENANCE_TYPE_META[m.type]?.label || m.type,
          m.title,
          formatDateVN(m.completedDate || m.scheduledDate),
          m.technician,
          MAINTENANCE_STATUS_META[m.status]?.label ||
            REQUEST_STATUS_META[m.status]?.label ||
            m.status,
          m.cost,
        ]),
      });
      toast.success('Đã xuất file báo cáo chi phí bảo trì Excel (CSV UTF-8).');
      return;
    }

    exportToExcelCSV({
      filename: `Bao-cao-tai-san-SecuAM-${today}`,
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
    const scopeText = `Phạm vi: ${
      categoryFilter === 'ALL' ? 'Tất cả danh mục' : categoryMap[String(categoryFilter)] || 'Danh mục'
    } | ${
      locationFilter === 'ALL' ? 'Tất cả vị trí' : locationMap[String(locationFilter)] || 'Vị trí'
    }`;

    const opened =
      activeTab === 'maintenance'
        ? exportToPrintablePDF({
            title: 'BÁO CÁO CHI PHÍ BẢO TRÌ & SỬA CHỮA THIẾT BỊ',
            subtitle: scopeText,
            summaryItems: [
              { label: 'Tổng chi phí', value: formatCurrencyVND(report.totalMaintenanceCost) },
              { label: 'Bảo trì định kỳ', value: formatCurrencyVND(report.preventiveCost) },
              { label: 'Sửa chữa sự cố', value: formatCurrencyVND(report.correctiveCost) },
              { label: 'Số phiếu bảo trì', value: report.maintenanceScheduleCount },
            ],
            headers: ['Mã phiếu', 'Thiết bị', 'Loại phiếu', 'Hạng mục', 'Ngày TH', 'Trạng thái', 'Chi phí'],
            rows: report.maintenanceItems.map((m) => [
              m.code,
              `${m.assetCode} — ${m.assetName}`,
              MAINTENANCE_TYPE_META[m.type]?.label || m.type,
              m.title,
              formatDateVN(m.completedDate || m.scheduledDate),
              MAINTENANCE_STATUS_META[m.status]?.label ||
            REQUEST_STATUS_META[m.status]?.label ||
            m.status,
              formatCurrencyVND(m.cost),
            ]),
          })
        : exportToPrintablePDF({
            title: 'BÁO CÁO THỐNG KÊ TÀI SẢN & THIẾT BỊ AN NINH',
            subtitle: scopeText,
            summaryItems: [
              { label: 'Tổng tài sản lọc', value: report.totalFilteredAssets },
              { label: 'Tổng giá trị', value: formatCurrencyVND(report.totalValue) },
              {
                label: 'Chi phí bảo trì',
                value: `${formatCurrencyVND(report.totalMaintenanceCost)} (${report.maintenanceScheduleCount} phiếu)`,
              },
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
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Từ ngày</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500 mb-1">Đến ngày</label>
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

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'overview'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Tổng quan tài sản ({report.totalFilteredAssets})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('maintenance')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'maintenance'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Chi phí bảo trì & sửa chữa ({report.maintenanceScheduleCount})
        </button>
      </div>

      {isApiSession && loading && !apiReport ? (
        <LoadingState message="Đang tổng hợp dữ liệu báo cáo..." />
      ) : activeTab === 'overview' ? (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Tổng tài sản theo lọc" value={report.totalFilteredAssets} tone="navy" icon={Download} />
            <StatCard title="Tổng giá trị đầu tư" value={formatCurrencyVND(report.totalValue)} tone="blue" />
            <StatCard
              title="Chi phí bảo trì & sửa chữa"
              value={formatCurrencyVND(report.totalMaintenanceCost)}
              subtitle={`${report.maintenanceScheduleCount} phiếu (${report.preventiveCount} định kỳ / ${report.correctiveCount} sửa chữa)`}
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
      ) : (
        <>
          {/* Maintenance & Repair Cost KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Tổng chi phí bảo trì & sửa chữa"
              value={formatCurrencyVND(report.totalMaintenanceCost)}
              subtitle={`${report.maintenanceScheduleCount} phiếu trong phạm vi lọc`}
              tone="amber"
              icon={Wrench}
            />
            <StatCard
              title="Bảo trì định kỳ"
              value={formatCurrencyVND(report.preventiveCost)}
              subtitle={`${report.preventiveCount} phiếu bảo trì`}
              tone="blue"
            />
            <StatCard
              title="Sửa chữa sự cố"
              value={formatCurrencyVND(report.correctiveCost)}
              subtitle={`${report.correctiveCount} phiếu sửa chữa`}
              tone="red"
            />
            <StatCard
              title="Chi phí đã hoàn thành"
              value={formatCurrencyVND(report.completedMaintenanceCost)}
              subtitle="Các phiếu đã nghiệm thu"
              tone="emerald"
            />
          </div>

          {/* Monthly Chart + Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Chi phí bảo trì & sửa chữa theo tháng
              </h3>
              {report.maintenanceByMonth.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  Chưa có dữ liệu chi phí trong khoảng thời gian đã chọn
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.maintenanceByMonth}
                      margin={{ top: 8, right: 12, left: 6, bottom: 8 }}
                    >
                      <CartesianGrid vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(val) =>
                          val >= 1_000_000 ? `${(val / 1_000_000).toFixed(1)}M` : `${Math.round(val / 1000)}K`
                        }
                      />
                      <Tooltip formatter={(value) => formatCurrencyVND(value)} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="preventiveCost"
                        name="Bảo trì định kỳ"
                        fill="#1d4ed8"
                        radius={[1, 1, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="correctiveCost"
                        name="Sửa chữa sự cố"
                        fill="#dc2626"
                        radius={[1, 1, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Chi phí theo danh mục thiết bị
              </h3>
              {report.maintenanceByCategory.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                  Chưa có dữ liệu chi phí theo danh mục
                </div>
              ) : (
                <div className="divide-y divide-slate-100 text-sm max-h-52 overflow-y-auto pr-1">
                  {report.maintenanceByCategory.map((cat) => (
                    <div key={cat.categoryId || cat.name} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{cat.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {cat.count} phiếu • Định kỳ {formatCurrencyVND(cat.preventiveCost)} • Sửa chữa{' '}
                          {formatCurrencyVND(cat.correctiveCost)}
                        </div>
                      </div>
                      <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatCurrencyVND(cat.totalCost)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Top Assets by Cost + Detailed Cost Table */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Thiết bị phát sinh chi phí cao
              </h3>
              {report.topMaintenanceAssets.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">Chưa có dữ liệu thiết bị</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {report.topMaintenanceAssets.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-blue-700">{a.code}</div>
                        <div className="text-xs font-medium text-slate-800 truncate">{a.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {a.categoryName} • {a.ticketCount} lượt
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrencyVND(a.totalCost)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-white rounded-sm border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Chi tiết phiếu bảo trì & sửa chữa ({report.maintenanceItems.length})
                </h3>
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  Tổng: {formatCurrencyVND(report.totalMaintenanceCost)}
                </span>
              </div>
              {report.maintenanceItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Không có phiếu bảo trì / sửa chữa nào phù hợp bộ lọc.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-100 rounded-sm">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Mã phiếu</th>
                        <th className="px-3 py-2 font-semibold">Thiết bị</th>
                        <th className="px-3 py-2 font-semibold">Loại</th>
                        <th className="px-3 py-2 font-semibold">Ngày TH</th>
                        <th className="px-3 py-2 font-semibold">Trạng thái</th>
                        <th className="px-3 py-2 font-semibold text-right">Chi phí</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.maintenanceItems.map((m) => {
                        const typeMeta = MAINTENANCE_TYPE_META[m.type] || { label: m.type, tone: 'slate' };
                        const statusMeta =
                          (m.source === 'REQUEST'
                            ? REQUEST_STATUS_META[m.status]
                            : MAINTENANCE_STATUS_META[m.status]) ||
                          MAINTENANCE_STATUS_META[m.status] ||
                          { label: m.status, tone: 'slate' };
                        return (
                          <tr key={m.id} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="font-mono font-semibold text-blue-700">{m.code}</div>
                              <div className="text-[10px] text-slate-400">
                                {m.source === 'REQUEST' ? 'Yêu cầu SC' : 'Lịch bảo trì'}
                              </div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-medium text-slate-800">{m.assetCode} — {m.assetName}</div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[220px]">{m.title}</div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
                            </td>
                            <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                              {formatDateVN(m.completedDate || m.scheduledDate)}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <Badge tone={statusMeta.tone} dot>{statusMeta.label}</Badge>
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {formatCurrencyVND(m.cost)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

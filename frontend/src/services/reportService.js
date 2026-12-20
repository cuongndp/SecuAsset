import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/reports';

function toDateOnly(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export async function getAssetReportApi({
  startDate = '',
  endDate = '',
  categoryId = 'ALL',
  locationId = 'ALL',
} = {}) {
  const params = new URLSearchParams();
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  if (categoryId && categoryId !== 'ALL') params.set('categoryId', String(categoryId));
  if (locationId && locationId !== 'ALL') params.set('locationId', String(locationId));

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}/assets${qs ? `?${qs}` : ''}`);
  const data = await parseApiJson(response, 'Không thể tải dữ liệu báo cáo tài sản.');
  const payload = data.data || {};

  return {
    totalFilteredAssets: payload.totalFilteredAssets ?? 0,
    totalValue: Number(payload.totalValue ?? 0),
    maintenanceScheduleCount: payload.maintenanceScheduleCount ?? 0,
    totalMaintenanceCost: Number(payload.totalMaintenanceCost ?? 0),
    preventiveCost: Number(payload.preventiveCost ?? 0),
    preventiveCount: payload.preventiveCount ?? 0,
    correctiveCost: Number(payload.correctiveCost ?? 0),
    correctiveCount: payload.correctiveCount ?? 0,
    completedMaintenanceCost: Number(payload.completedMaintenanceCost ?? 0),
    assignmentCount: payload.assignmentCount ?? 0,
    returnCount: payload.returnCount ?? 0,
    byCategory: (payload.byCategory || []).map((c) => ({
      categoryId: c.categoryId,
      name: c.name,
      count: c.count ?? 0,
    })),
    byLocation: (payload.byLocation || []).map((l) => ({
      locationId: l.locationId,
      name: l.code,
      fullName: l.fullName,
      count: l.count ?? 0,
    })),
    byStatus: Object.fromEntries(
      (payload.byStatus || []).map((s) => [s.statusCode, s.count ?? 0])
    ),
    timeline: (payload.timeline || []).map((t) => ({
      month: t.month,
      count: t.count ?? 0,
    })),
    assets: (payload.assets || []).map((a) => ({
      id: a.assetId,
      code: a.assetCode,
      name: a.name,
      categoryName: a.categoryName || '—',
      locationName: a.locationName || '—',
      purchaseDate: toDateOnly(a.purchaseDate),
      value: Number(a.value ?? 0),
      status: a.statusCode || 'IN_STOCK',
    })),
    maintenanceByMonth: (payload.maintenanceByMonth || []).map((m) => ({
      month: m.month,
      preventiveCost: Number(m.preventiveCost ?? 0),
      correctiveCost: Number(m.correctiveCost ?? 0),
      totalCost: Number(m.totalCost ?? 0),
      count: m.count ?? 0,
    })),
    maintenanceByCategory: (payload.maintenanceByCategory || []).map((c) => ({
      categoryId: c.categoryId,
      name: c.name,
      preventiveCost: Number(c.preventiveCost ?? 0),
      correctiveCost: Number(c.correctiveCost ?? 0),
      totalCost: Number(c.totalCost ?? 0),
      count: c.count ?? 0,
    })),
    topMaintenanceAssets: (payload.topMaintenanceAssets || []).map((a) => ({
      id: a.assetId,
      code: a.assetCode,
      name: a.name,
      categoryName: a.categoryName || '—',
      totalCost: Number(a.totalCost ?? 0),
      ticketCount: a.ticketCount ?? 0,
    })),
    maintenanceItems: (payload.maintenanceItems || []).map((m) => ({
      id: `${m.source || 'SCHEDULE'}-${m.scheduleId}`,
      source: m.source || 'SCHEDULE',
      code: m.maintenanceCode,
      assetId: m.assetId,
      assetCode: m.assetCode,
      assetName: m.assetName,
      categoryName: m.categoryName || '—',
      title: m.title,
      type: m.maintenanceType || 'PREVENTIVE',
      status: m.status || 'SCHEDULED',
      scheduledDate: toDateOnly(m.scheduledDate),
      completedDate: toDateOnly(m.completedDate),
      technician: m.technicianName || '—',
      cost: Number(m.cost ?? 0),
    })),
  };
}

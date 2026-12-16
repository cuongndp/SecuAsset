import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/maintenance';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapMaintenance(item) {
  return {
    id: item.scheduleId,
    scheduleId: item.scheduleId,
    code: item.maintenanceCode,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    title: item.title || '',
    type: item.maintenanceType || 'PREVENTIVE',
    scheduledDate: toDateInput(item.scheduledDate),
    completedDate: toDateInput(item.completedDate),
    technician: item.technicianName || '',
    cost: item.cost ?? 0,
    status: item.status || 'SCHEDULED',
    notes: item.notes || '',
  };
}

export async function getMaintenanceApi({ search = '', status = 'ALL' } = {}) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  if (status && status !== 'ALL') params.set('status', status);

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách lịch bảo trì.');
  return (json.data || []).map(mapMaintenance);
}

export async function createMaintenanceApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assetId: Number(payload.assetId),
      title: String(payload.title || '').trim(),
      maintenanceType: payload.type || 'PREVENTIVE',
      scheduledDate: payload.scheduledDate || null,
      technicianName: payload.technician?.trim() || null,
      cost: Number(payload.cost) || 0,
      status: payload.status || 'SCHEDULED',
      notes: payload.notes?.trim() || null,
    }),
  });
  const json = await parseApiJson(response, 'Không thể tạo lịch bảo trì thiết bị.');
  return mapMaintenance(json.data);
}

export async function updateMaintenanceApi(id, payload) {
  const body = {};
  if (payload.title !== undefined) body.title = String(payload.title).trim();
  if (payload.type !== undefined) body.maintenanceType = payload.type;
  if (payload.scheduledDate !== undefined) body.scheduledDate = payload.scheduledDate || null;
  if (payload.technician !== undefined) body.technicianName = payload.technician?.trim() || '';
  if (payload.cost !== undefined) body.cost = Number(payload.cost) || 0;
  if (payload.status !== undefined) body.status = payload.status;
  if (payload.notes !== undefined) body.notes = payload.notes?.trim() || '';

  const response = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await parseApiJson(response, 'Không thể cập nhật phiếu bảo trì.');
  return mapMaintenance(json.data);
}

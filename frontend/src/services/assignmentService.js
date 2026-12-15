import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/assignments';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapAssignment(item) {
  return {
    id: item.assignmentId,
    assignmentId: item.assignmentId,
    code: item.assignmentCode,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    assetModel: item.assetModel || '',
    assetSerial: item.assetSerial || '',
    employeeId: item.employeeId,
    employeeName: item.employeeName || '',
    departmentId: item.departmentId,
    departmentName: item.departmentName || '',
    locationId: item.locationId ?? null,
    locationName: item.locationName || '',
    assignedById: item.assignedById,
    assignedBy: item.assignedByName || 'Quản lý tài sản',
    assignedDate: toDateInput(item.assignedDate),
    handoverStatus: item.handoverStatus || 'PENDING_CONFIRM',
    confirmedAt: item.confirmedAt || null,
    note: item.note || '',
  };
}

export async function getAssignmentsApi(search = '') {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const json = await parseApiJson(response, 'Không thể tải danh sách phiếu cấp phát.');
  return (json.data || []).map(mapAssignment);
}

export async function createAssignmentApi(payload) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      assetId: Number(payload.assetId),
      employeeId: Number(payload.employeeId),
      departmentId: Number(payload.departmentId),
      locationId: payload.locationId ? Number(payload.locationId) : null,
      assignedDate: payload.assignedDate || null,
      note: payload.note?.trim() || null,
    }),
  });
  const json = await parseApiJson(response, 'Không thể lập phiếu cấp phát tài sản.');
  return mapAssignment(json.data);
}

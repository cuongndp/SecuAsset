import { authorizedFetch } from './authService';

const API_BASE = '/api/audit-logs';

export async function parseApiJson(response, fallbackMsg) {
  if (response.status === 403) {
    throw new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(fallbackMsg);
  }
  if (!response.ok || !data?.success) {
    if (data?.errors && typeof data.errors === 'object') {
      const firstErr = Object.values(data.errors).flat()[0];
      if (firstErr) throw new Error(String(firstErr));
    }
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

function formatTimestamp(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function mapAuditLog(item) {
  return {
    id: item.logId,
    logId: item.logId,
    timestamp: formatTimestamp(item.createdAt),
    createdAt: item.createdAt || null,
    actorEmail: item.actorEmail || '',
    actorName: item.actorName || item.actorEmail || 'Hệ thống',
    role: item.roleCode || 'SYSTEM',
    action: item.action || '',
    module: item.module || '',
    target: item.targetSummary || '',
    entityName: item.entityName || '',
    entityId: item.entityId || '',
    ipAddress: item.ipAddress || '-',
    status: item.status || 'SUCCESS',
  };
}

export async function getAuditLogsApi({
  search = '',
  actorEmail = 'ALL',
  fromDate = '',
  toDate = '',
} = {}) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set('search', search.trim());
  if (actorEmail && actorEmail !== 'ALL') params.set('actorEmail', actorEmail);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);

  const qs = params.toString();
  const response = await authorizedFetch(`${API_BASE}${qs ? `?${qs}` : ''}`);
  const data = await parseApiJson(response, 'Không thể tải nhật ký hoạt động hệ thống.');
  return (data.data || []).map(mapAuditLog);
}

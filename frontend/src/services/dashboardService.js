import { authorizedFetch } from './authService';
import { mapAuditLog, parseApiJson } from './auditLogService';

const API_BASE = '/api/admin/dashboard';

export async function getAdminDashboardApi() {
  const response = await authorizedFetch(API_BASE);
  const data = await parseApiJson(response, 'Không thể tải dữ liệu tổng quan hệ thống.');
  const payload = data.data || {};

  return {
    totalUsers: payload.totalUsers ?? 0,
    activeUsers: payload.activeUsers ?? 0,
    lockedUsers: payload.lockedUsers ?? 0,
    totalRoles: payload.totalRoles ?? 0,
    totalDepartments: payload.totalDepartments ?? 0,
    activeDepartments: payload.activeDepartments ?? 0,
    usersByRole: (payload.usersByRole || []).map((r) => ({
      roleCode: r.roleCode,
      roleName: r.roleName || r.roleCode,
      count: r.count ?? 0,
    })),
    activityByModule: (payload.activityByModule || []).map((m) => ({
      module: m.module,
      count: m.count ?? 0,
    })),
    recentLogs: (payload.recentLogs || []).map(mapAuditLog),
  };
}

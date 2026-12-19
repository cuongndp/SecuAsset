import { authorizedFetch } from './authService';
import { mapAuditLog, parseApiJson } from './auditLogService';
import { cachedFetch } from './clientCache';
import { mapRepairRequest } from './repairRequestService';

export async function getAdminDashboardApi() {
  const response = await authorizedFetch('/api/admin/dashboard');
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

export async function getManagerDashboardApi({ force = false } = {}) {
  return cachedFetch(
    'dashboard:manager',
    async () => {
      const response = await authorizedFetch('/api/manager/dashboard');
      const data = await parseApiJson(response, 'Không thể tải dữ liệu tổng quan tài sản.');
      const payload = data.data || {};

      return {
        totalAssets: payload.totalAssets ?? 0,
        inUseCount: payload.inUseCount ?? 0,
        inStockCount: payload.inStockCount ?? 0,
        maintenanceCount: payload.maintenanceCount ?? 0,
        brokenCount: payload.brokenCount ?? 0,
        disposedCount: payload.disposedCount ?? 0,
        pendingRepairCount: payload.pendingRepairCount ?? 0,
        byCategory: (payload.byCategory || []).map((c) => ({
          categoryId: c.categoryId,
          name: c.categoryName || '',
          count: c.count ?? 0,
        })),
        recentRepairRequests: (payload.recentRepairRequests || []).map(mapRepairRequest),
      };
    },
    { ttlMs: 15_000, force }
  );
}

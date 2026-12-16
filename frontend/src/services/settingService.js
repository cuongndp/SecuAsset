import { authorizedFetch } from './authService';
import { cachedFetch, invalidateClientCacheByPrefix } from './clientCache';

const API_BASE = '/api/settings';

async function parseApiJson(response, fallbackMsg) {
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

function mapSettings(s) {
  return {
    systemName: s.systemName || 'SecuAM Enterprise',
    systemSubtitle: s.systemSubtitle || '',
    companyName: s.companyName || '',
    supportEmail: s.supportEmail || '',
    hotline: s.hotline || '',
    timezone: s.timezone || 'Asia/Ho_Chi_Minh (GMT+7)',
    primaryTheme: s.primaryTheme || 'navy-blue',
    compactSidebarDefault: Boolean(s.compactSidebarDefault),
    showBreadcrumb: s.showBreadcrumb !== false,
    enableEmailNotification: s.enableEmailNotification !== false,
    enableBrowserAlert: s.enableBrowserAlert !== false,
    warrantyAlertDays: Number(s.warrantyAlertDays ?? 30),
    maintenanceReminderDays: Number(s.maintenanceReminderDays ?? 7),
    adminContactName: s.adminContactName || '',
    adminContactEmail: s.adminContactEmail || '',
    adminContactPhone: s.adminContactPhone || '',
    sessionTimeoutMinutes: Number(s.sessionTimeoutMinutes ?? 60),
    updatedAt: s.updatedAt || null,
  };
}

export async function getSettingsApi({ force = false } = {}) {
  return cachedFetch(
    'settings:system',
    async () => {
      const res = await authorizedFetch(API_BASE);
      const json = await parseApiJson(res, 'Không thể tải cấu hình hệ thống.');
      return mapSettings(json.data);
    },
    { force }
  );
}

export async function updateSettingsApi(payload) {
  const res = await authorizedFetch(API_BASE, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemName: payload.systemName.trim(),
      systemSubtitle: payload.systemSubtitle?.trim() || null,
      companyName: payload.companyName?.trim() || null,
      supportEmail: payload.supportEmail.trim(),
      hotline: payload.hotline?.trim() || null,
      timezone: (payload.timezone || 'Asia/Ho_Chi_Minh (GMT+7)').trim(),
      primaryTheme: payload.primaryTheme || 'navy-blue',
      compactSidebarDefault: Boolean(payload.compactSidebarDefault),
      showBreadcrumb: Boolean(payload.showBreadcrumb),
      enableEmailNotification: Boolean(payload.enableEmailNotification),
      enableBrowserAlert: Boolean(payload.enableBrowserAlert),
      warrantyAlertDays: Number(payload.warrantyAlertDays) || 30,
      maintenanceReminderDays: Number(payload.maintenanceReminderDays) || 7,
      adminContactName: payload.adminContactName?.trim() || null,
      adminContactEmail: payload.adminContactEmail?.trim() || null,
      adminContactPhone: payload.adminContactPhone?.trim() || null,
      sessionTimeoutMinutes: Number(payload.sessionTimeoutMinutes) || 60,
    }),
  });
  const json = await parseApiJson(res, 'Không thể lưu cấu hình hệ thống.');
  invalidateClientCacheByPrefix('settings:');
  return { item: mapSettings(json.data), message: json.message };
}

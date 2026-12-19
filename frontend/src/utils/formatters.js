export function formatCurrencyVND(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateVN(dateString) {
  if (!dateString) return '—';
  const normalized = String(dateString).slice(0, 10);
  const parts = normalized.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateString;
}

export function getNowTimestamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mi = String(now.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

export const ASSET_STATUS_META = {
  IN_USE: { label: 'Đang sử dụng', tone: 'blue' },
  IN_STOCK: { label: 'Trong kho', tone: 'emerald' },
  MAINTENANCE: { label: 'Đang bảo trì', tone: 'amber' },
  BROKEN: { label: 'Bị hỏng', tone: 'red' },
  DISPOSED: { label: 'Đã thanh lý', tone: 'slate' },
};

export const HANDOVER_STATUS_META = {
  PENDING_CONFIRM: { label: 'Chờ xác nhận nhận', tone: 'amber' },
  CONFIRMED: { label: 'Đã xác nhận nhận', tone: 'emerald' },
  PENDING_RETURN: { label: 'Chờ xác nhận trả', tone: 'purple' },
};

export const REQUEST_STATUS_META = {
  PENDING: { label: 'Chờ tiếp nhận', tone: 'amber' },
  APPROVED: { label: 'Đã tiếp nhận', tone: 'blue' },
  IN_PROGRESS: { label: 'Đang xử lý', tone: 'indigo' },
  COMPLETED: { label: 'Hoàn thành', tone: 'emerald' },
  REJECTED: { label: 'Từ chối', tone: 'red' },
};

export const MAINTENANCE_STATUS_META = {
  SCHEDULED: { label: 'Đã lên lịch', tone: 'blue' },
  IN_PROGRESS: { label: 'Đang thực hiện', tone: 'amber' },
  COMPLETED: { label: 'Hoàn thành', tone: 'emerald' },
  OVERDUE: { label: 'Quá hạn', tone: 'red' },
};

export const USER_STATUS_META = {
  ACTIVE: { label: 'Hoạt động', tone: 'emerald' },
  LOCKED: { label: 'Đã khóa', tone: 'red' },
};

export const ROLE_META = {
  ADMIN: { label: 'Quản trị viên', tone: 'navy', homePath: '/admin/dashboard' },
  MANAGER: { label: 'Quản lý', tone: 'blue', homePath: '/manager/dashboard' },
  EMPLOYEE: { label: 'Nhân viên', tone: 'emerald', homePath: '/employee/dashboard' },
};

export const PRIORITY_META = {
  LOW: { label: 'Thấp', tone: 'slate' },
  MEDIUM: { label: 'Trung bình', tone: 'blue' },
  HIGH: { label: 'Cao', tone: 'amber' },
  URGENT: { label: 'Khẩn cấp', tone: 'red' },
};

export const STOCKTAKE_RESULT_META = {
  MATCH: { label: 'Khớp dữ liệu', tone: 'emerald' },
  MISMATCH_LOCATION: { label: 'Sai vị trí', tone: 'amber' },
  MISMATCH_STATUS: { label: 'Sai tình trạng', tone: 'indigo' },
  MISSING: { label: 'Thiếu / Chưa thấy', tone: 'red' },
};

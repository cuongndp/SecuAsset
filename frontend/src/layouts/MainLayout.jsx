export const ADMIN_MENU = [
  { key: 'dashboard', label: 'Tổng quan (Dashboard)', path: '/admin/dashboard' },
  { key: 'users', label: 'Quản lý người dùng', path: '/admin/users' },
  { key: 'permissions', label: 'Phân quyền hệ thống', path: '/admin/permissions' },
  { key: 'catalog', label: 'Danh mục & Vị trí', path: '/admin/catalog' },
  { key: 'status-labels', label: 'Nhãn trạng thái', path: '/admin/status-labels' },
  { key: 'locations', label: 'Cây vị trí 3 cấp', path: '/admin/locations' },
  { key: 'audit-logs', label: 'Nhật ký hệ thống', path: '/admin/audit-logs' },
  { key: 'settings', label: 'Cấu hình chung', path: '/admin/settings' },
];

export const TECHNICIAN_MENU = [
  { key: 'tech-alerts', label: 'Cảnh báo hiện trường', path: '/tech/alerts' },
  { key: 'tech-mt-list', label: 'Phiếu bảo trì', path: '/tech/maintenance' },
  { key: 'tech-mt-new', label: 'Tạo phiếu bảo trì', path: '/tech/maintenance/new' },
  { key: 'tech-mt-detail', label: 'Chi tiết phiếu (Mẫu)', path: '/tech/maintenance/MT-001' },
  { key: 'tech-mt-types', label: 'Loại bảo trì', path: '/tech/maintenance-types' },
  { key: 'tech-qr-gen', label: 'Sinh mã QR', path: '/tech/qr-generate' },
  { key: 'tech-qr-print', label: 'In tem QR', path: '/tech/qr-print' },
  { key: 'tech-qr-scan', label: 'Quét mã QR', path: '/tech/qr-scan' },
];
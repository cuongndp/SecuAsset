import {
  Activity,
  Building2,
  FolderKanban,
  LayoutDashboard,
  MapPin,
  Settings,
  Users,
} from 'lucide-react';
import { RoleLayout } from './RoleLayout';

const ADMIN_MENU = [
  { group: 'Tổng quan', label: 'Tổng quan', path: '/admin/dashboard', icon: LayoutDashboard },
  { group: 'Tổ chức & Nhân sự', label: 'Tài khoản', path: '/admin/users', icon: Users },
  { group: 'Tổ chức & Nhân sự', label: 'Phòng ban', path: '/admin/departments', icon: Building2 },
  { group: 'Danh mục', label: 'Danh mục thiết bị', path: '/admin/categories', icon: FolderKanban },
  { group: 'Danh mục', label: 'Vị trí lưu trữ', path: '/admin/locations', icon: MapPin },
  { group: 'Hệ thống', label: 'Nhật ký hoạt động', path: '/admin/activity-logs', icon: Activity },
  { group: 'Hệ thống', label: 'Cấu hình', path: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  return (
    <RoleLayout
      menuItems={ADMIN_MENU}
      roleTitle="Quản trị hệ thống"
      homePath="/admin/dashboard"
      profilePath="/admin/profile"
      extraRouteTitles={{
        '/admin/profile': 'Thông tin cá nhân',
      }}
    />
  );
}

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
  { label: 'Tổng quan Admin', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Quản lý tài khoản', path: '/admin/users', icon: Users },
  { label: 'Quản lý phòng ban', path: '/admin/departments', icon: Building2 },
  { label: 'Danh mục tài sản', path: '/admin/categories', icon: FolderKanban },
  { label: 'Quản lý vị trí', path: '/admin/locations', icon: MapPin },
  { label: 'Nhật ký hệ thống', path: '/admin/activity-logs', icon: Activity },
  { label: 'Cấu hình hệ thống', path: '/admin/settings', icon: Settings },
];

export default function AdminLayout() {
  return (
    <RoleLayout
      menuItems={ADMIN_MENU}
      roleTitle="Cổng Quản trị (Admin)"
      roleSubtitle="Quản trị tài khoản, phòng ban & danh mục hệ thống"
      homePath="/admin/dashboard"
      profilePath="/admin/profile"
      extraRouteTitles={{
        '/admin/profile': 'Thông tin cá nhân',
      }}
    />
  );
}

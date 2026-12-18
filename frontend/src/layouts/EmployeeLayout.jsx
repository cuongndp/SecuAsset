import { useMemo } from 'react';
import {
  AlertTriangle,
  ClipboardList,
  LayoutDashboard,
  Package,
  UserCircle,
  Wrench,
} from 'lucide-react';
import { RoleLayout } from './RoleLayout';
import { useAuth } from '../hooks/useAuth';
import { useData } from '../hooks/useData';

export default function EmployeeLayout() {
  const { currentUser } = useAuth();
  const { assets } = useData();

  const pendingConfirmCount = useMemo(
    () =>
      assets.filter(
        (a) => a.assignedUserId === currentUser?.id && a.handoverStatus === 'PENDING_CONFIRM'
      ).length,
    [assets, currentUser]
  );

  const menuItems = useMemo(
    () => [
      { group: 'Tài sản', label: 'Tổng quan', path: '/employee/dashboard', icon: LayoutDashboard },
      {
        group: 'Tài sản',
        label: 'Tài sản của tôi',
        path: '/employee/my-assets',
        icon: Package,
        badge: pendingConfirmCount,
      },
      { group: 'Yêu cầu', label: 'Báo hỏng thiết bị', path: '/employee/report-damage', icon: AlertTriangle },
      { group: 'Yêu cầu', label: 'Bảo trì & sửa chữa', path: '/employee/maintenance-requests', icon: Wrench },
      { group: 'Yêu cầu', label: 'Yêu cầu & bàn giao', path: '/employee/my-requests', icon: ClipboardList },
      { group: 'Cá nhân', label: 'Thông tin cá nhân', path: '/employee/profile', icon: UserCircle },
    ],
    [pendingConfirmCount]
  );

  return (
    <RoleLayout
      menuItems={menuItems}
      roleTitle="Tài sản cá nhân"
      homePath="/employee/dashboard"
      profilePath="/employee/profile"
      extraRouteTitles={{
        '/employee/my-assets/': 'Chi tiết thiết bị được cấp',
      }}
    />
  );
}

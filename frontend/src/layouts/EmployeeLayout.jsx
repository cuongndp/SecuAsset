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
      { label: 'Tổng quan cá nhân', path: '/employee/dashboard', icon: LayoutDashboard },
      {
        label: 'Tài sản của tôi',
        path: '/employee/my-assets',
        icon: Package,
        badge: pendingConfirmCount,
      },
      { label: 'Báo hỏng thiết bị', path: '/employee/report-damage', icon: AlertTriangle },
      { label: 'Yêu cầu bảo trì & sửa chữa', path: '/employee/maintenance-requests', icon: Wrench },
      { label: 'Yêu cầu & Bàn giao', path: '/employee/my-requests', icon: ClipboardList },
      { label: 'Thông tin cá nhân', path: '/employee/profile', icon: UserCircle },
    ],
    [pendingConfirmCount]
  );

  return (
    <RoleLayout
      menuItems={menuItems}
      roleTitle="Cổng Nhân viên (Employee)"
      roleSubtitle="Theo dõi tài sản được cấp & gửi yêu cầu hỗ trợ"
      homePath="/employee/dashboard"
      profilePath="/employee/profile"
      extraRouteTitles={{
        '/employee/my-assets/': 'Chi tiết thiết bị được cấp',
      }}
    />
  );
}

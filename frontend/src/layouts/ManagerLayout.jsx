import { useMemo } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ClipboardCheck,
  FolderTree,
  LayoutDashboard,
  PackageCheck,
  RotateCcw,
  Send,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { RoleLayout } from './RoleLayout';
import { useData } from '../hooks/useData';

export default function ManagerLayout() {
  const { repairRequests } = useData();

  const pendingRepairCount = useMemo(
    () => repairRequests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length,
    [repairRequests]
  );

  const menuItems = useMemo(
    () => [
      { label: 'Tổng quan Tài sản', path: '/manager/dashboard', icon: LayoutDashboard },
      { label: 'Quản lý tài sản', path: '/manager/assets', icon: PackageCheck },
      { label: 'Danh mục thiết bị', path: '/manager/categories', icon: FolderTree },
      { label: 'Cấp phát tài sản', path: '/manager/assignments', icon: Send },
      { label: 'Thu hồi tài sản', path: '/manager/returns', icon: RotateCcw },
      { label: 'Điều chuyển tài sản', path: '/manager/transfers', icon: ArrowLeftRight },
      { label: 'Bảo trì & Sửa chữa', path: '/manager/maintenance', icon: Wrench },
      {
        label: 'Yêu cầu sửa chữa',
        path: '/manager/repair-requests',
        icon: ShieldAlert,
        badge: pendingRepairCount,
      },
      { label: 'Kiểm kê tài sản', path: '/manager/inventory', icon: ClipboardCheck },
      { label: 'Báo cáo thống kê', path: '/manager/reports', icon: BarChart3 },
    ],
    [pendingRepairCount]
  );

  return (
    <RoleLayout
      menuItems={menuItems}
      roleTitle="Quản lý Tài sản (Manager)"
      roleSubtitle="Vòng đời tài sản, bàn giao, bảo trì & kiểm kê"
      homePath="/manager/dashboard"
      profilePath="/manager/profile"
      extraRouteTitles={{
        '/manager/assets/': 'Chi tiết tài sản',
        '/manager/profile': 'Thông tin cá nhân',
      }}
    />
  );
}

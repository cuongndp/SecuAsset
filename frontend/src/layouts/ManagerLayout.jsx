import { useEffect, useMemo, useState } from 'react';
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
import { useAuth } from '../hooks/useAuth';
import { useData } from '../hooks/useData';
import { getManagerDashboardApi } from '../services/dashboardService';

export default function ManagerLayout() {
  const { isApiSession } = useAuth();
  const { repairRequests } = useData();
  const [apiPendingCount, setApiPendingCount] = useState(0);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    getManagerDashboardApi()
      .then((d) => {
        if (active) setApiPendingCount(d.pendingRepairCount ?? 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const pendingRepairCount = useMemo(
    () =>
      isApiSession
        ? apiPendingCount
        : repairRequests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length,
    [isApiSession, apiPendingCount, repairRequests]
  );

  const menuItems = useMemo(
    () => [
      { group: 'Tổng quan', label: 'Tổng quan tài sản', path: '/manager/dashboard', icon: LayoutDashboard },
      { group: 'Kho & Tài sản', label: 'Danh sách tài sản', path: '/manager/assets', icon: PackageCheck },
      { group: 'Kho & Tài sản', label: 'Danh mục thiết bị', path: '/manager/categories', icon: FolderTree },
      { group: 'Luân chuyển', label: 'Cấp phát', path: '/manager/assignments', icon: Send },
      { group: 'Luân chuyển', label: 'Thu hồi', path: '/manager/returns', icon: RotateCcw },
      { group: 'Luân chuyển', label: 'Điều chuyển', path: '/manager/transfers', icon: ArrowLeftRight },
      { group: 'Kỹ thuật & Kiểm kê', label: 'Bảo trì & sửa chữa', path: '/manager/maintenance', icon: Wrench },
      {
        group: 'Kỹ thuật & Kiểm kê',
        label: 'Yêu cầu sửa chữa',
        path: '/manager/repair-requests',
        icon: ShieldAlert,
        badge: pendingRepairCount,
      },
      { group: 'Kỹ thuật & Kiểm kê', label: 'Kiểm kê', path: '/manager/inventory', icon: ClipboardCheck },
      { group: 'Kỹ thuật & Kiểm kê', label: 'Báo cáo thống kê', path: '/manager/reports', icon: BarChart3 },
    ],
    [pendingRepairCount]
  );

  return (
    <RoleLayout
      menuItems={menuItems}
      roleTitle="Quản lý tài sản"
      homePath="/manager/dashboard"
      profilePath="/manager/profile"
      extraRouteTitles={{
        '/manager/assets/': 'Chi tiết tài sản',
        '/manager/profile': 'Thông tin cá nhân',
      }}
    />
  );
}

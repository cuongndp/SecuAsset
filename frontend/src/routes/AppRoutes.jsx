import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuth } from '../hooks/useAuth';
import { ROLE_META } from '../utils/formatters';

import Login from '../pages/auth/Login';

import AdminLayout from '../layouts/AdminLayout';
import AdminDashboard from '../pages/admin/Dashboard';
import AdminUsers from '../pages/admin/Users';
import AdminDepartments from '../pages/admin/Departments';
import AdminCategories from '../pages/admin/Categories';
import AdminLocations from '../pages/admin/Locations';
import AdminActivityLogs from '../pages/admin/ActivityLogs';
import AdminSettings from '../pages/admin/Settings';

import ManagerLayout from '../layouts/ManagerLayout';
import ManagerDashboard from '../pages/manager/Dashboard';
import ManagerAssets from '../pages/manager/Assets';
import ManagerAssetDetails from '../pages/manager/AssetDetails';
import ManagerAssetCategories from '../pages/manager/AssetCategories';
import ManagerAssetAssignments from '../pages/manager/AssetAssignments';
import ManagerAssetReturns from '../pages/manager/AssetReturns';
import ManagerAssetTransfers from '../pages/manager/AssetTransfers';
import ManagerMaintenance from '../pages/manager/Maintenance';
import ManagerRepairRequests from '../pages/manager/RepairRequests';
import ManagerInventory from '../pages/manager/Inventory';
import ManagerReports from '../pages/manager/Reports';

import EmployeeLayout from '../layouts/EmployeeLayout';
import EmployeeDashboard from '../pages/employee/Dashboard';
import EmployeeMyAssets from '../pages/employee/MyAssets';
import EmployeeAssetDetails from '../pages/employee/AssetDetails';
import EmployeeReportDamage from '../pages/employee/ReportDamage';
import EmployeeMaintenanceRequests from '../pages/employee/MaintenanceRequests';
import EmployeeMyRequests from '../pages/employee/MyRequests';
import EmployeeProfile from '../pages/employee/Profile';

function RootRedirect() {
  const { isAuthenticated, currentUser } = useAuth();
  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={ROLE_META[currentUser.role]?.homePath || '/login'} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<Login />} />

      {/* Admin Portal */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="departments" element={<AdminDepartments />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="locations" element={<AdminLocations />} />
          <Route path="activity-logs" element={<AdminActivityLogs />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="profile" element={<EmployeeProfile />} />
        </Route>
      </Route>

      {/* Manager Portal */}
      <Route element={<ProtectedRoute allowedRoles={['MANAGER']} />}>
        <Route path="/manager" element={<ManagerLayout />}>
          <Route index element={<Navigate to="/manager/dashboard" replace />} />
          <Route path="dashboard" element={<ManagerDashboard />} />
          <Route path="assets" element={<ManagerAssets />} />
          <Route path="assets/:id" element={<ManagerAssetDetails />} />
          <Route path="categories" element={<ManagerAssetCategories />} />
          <Route path="assignments" element={<ManagerAssetAssignments />} />
          <Route path="returns" element={<ManagerAssetReturns />} />
          <Route path="transfers" element={<ManagerAssetTransfers />} />
          <Route path="maintenance" element={<ManagerMaintenance />} />
          <Route path="repair-requests" element={<ManagerRepairRequests />} />
          <Route path="inventory" element={<ManagerInventory />} />
          <Route path="reports" element={<ManagerReports />} />
          <Route path="profile" element={<EmployeeProfile />} />
        </Route>
      </Route>

      {/* Employee Portal */}
      <Route element={<ProtectedRoute allowedRoles={['EMPLOYEE']} />}>
        <Route path="/employee" element={<EmployeeLayout />}>
          <Route index element={<Navigate to="/employee/dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="my-assets" element={<EmployeeMyAssets />} />
          <Route path="my-assets/:id" element={<EmployeeAssetDetails />} />
          <Route path="report-damage" element={<EmployeeReportDamage />} />
          <Route path="maintenance-requests" element={<EmployeeMaintenanceRequests />} />
          <Route path="my-requests" element={<EmployeeMyRequests />} />
          <Route path="profile" element={<EmployeeProfile />} />
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

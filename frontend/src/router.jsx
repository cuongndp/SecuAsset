import DashboardAdmin from './pages/admin/DashboardAdmin';
import UsersPage from './pages/admin/UsersPage';
import PermissionsPage from './pages/admin/PermissionsPage';
import CatalogPage from './pages/admin/CatalogPage';
import StatusLabelsPage from './pages/admin/StatusLabelsPage';
import LocationsPage from './pages/admin/LocationsPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import SettingsPage from './pages/admin/SettingsPage';
import AlertsPage from './pages/tech/AlertsPage';
import MaintenancePage from './pages/tech/MaintenancePage';
import MaintenanceFormPage from './pages/tech/MaintenanceFormPage';
import MaintenanceDetailPage from './pages/tech/MaintenanceDetailPage';
import MaintenanceTypesPage from './pages/tech/MaintenanceTypesPage';
import QrGeneratePage from './pages/tech/QrGeneratePage';
import QrPrintPage from './pages/tech/QrPrintPage';
import QrScanPage from './pages/tech/QrScanPage';

export const adminRoutes = [
  { path: '/admin/dashboard', element: <DashboardAdmin /> },
  { path: '/admin/users', element: <UsersPage /> },
  { path: '/admin/permissions', element: <PermissionsPage /> },
  { path: '/admin/catalog', element: <CatalogPage /> },
  { path: '/admin/status-labels', element: <StatusLabelsPage /> },
  { path: '/admin/locations', element: <LocationsPage /> },
  { path: '/admin/audit-logs', element: <AuditLogPage /> },
  { path: '/admin/settings', element: <SettingsPage /> },
  { path: '/tech/alerts', element: <AlertsPage /> },
  { path: '/tech/maintenance', element: <MaintenancePage /> },
  { path: '/tech/maintenance/new', element: <MaintenanceFormPage /> },
  { path: '/tech/maintenance/:id', element: <MaintenanceDetailPage /> },
  { path: '/tech/maintenance-types', element: <MaintenanceTypesPage /> },
  { path: '/tech/qr-generate', element: <QrGeneratePage /> },
  { path: '/tech/qr-print', element: <QrPrintPage /> },
  { path: '/tech/qr-scan', element: <QrScanPage /> },
];
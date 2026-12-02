import React, { useState } from 'react';
import { ADMIN_MENU, TECHNICIAN_MENU } from './layouts/MainLayout';
import DashboardAdmin from './pages/admin/DashboardAdmin';
import UsersPage from './pages/admin/UsersPage';
import PermissionsPage from './pages/admin/PermissionsPage';
import CategoriesLocationsPage from './pages/admin/CategoriesLocationsPage';
import StatusLabelsPage from './pages/admin/StatusLabelsPage';
import LocationTreePage from './pages/admin/LocationTreePage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import SystemSettingsPage from './pages/admin/SystemSettingsPage';

import AlertsPage from './pages/tech/AlertsPage';
import MaintenancePage from './pages/tech/MaintenancePage';
import MaintenanceFormPage from './pages/tech/MaintenanceFormPage';
import MaintenanceDetailPage from './pages/tech/MaintenanceDetailPage';
import MaintenanceTypesPage from './pages/tech/MaintenanceTypesPage';
import QrGeneratePage from './pages/tech/QrGeneratePage';
import QrPrintPage from './pages/tech/QrPrintPage';
import QrScanPage from './pages/tech/QrScanPage';

function App() {
  const initialPath = window.location.pathname.startsWith('/tech')
    ? window.location.pathname
    : '/admin/dashboard';

  const [role, setRole] = useState(initialPath.startsWith('/tech') ? 'TECHNICIAN' : 'ADMIN');
  const [currentPath, setCurrentPath] = useState(initialPath);

  const menuItems = role === 'TECHNICIAN' ? TECHNICIAN_MENU : ADMIN_MENU;

  const handleSwitchRole = (nextRole) => {
    setRole(nextRole);
    const defaultPath = nextRole === 'TECHNICIAN' ? '/tech/alerts' : '/admin/dashboard';
    setCurrentPath(defaultPath);
    window.history.pushState({}, '', defaultPath);
  };

  const handleNavigate = (path) => {
    setCurrentPath(path);
    window.history.pushState({}, '', path);
  };

  const renderPage = () => {
    if (currentPath.startsWith('/tech/maintenance/') && currentPath !== '/tech/maintenance/new') {
      return <MaintenanceDetailPage />;
    }

    switch (currentPath) {
      case '/admin/dashboard':
        return <DashboardAdmin />;
      case '/admin/users':
        return <UsersPage />;
      case '/admin/permissions':
        return <PermissionsPage />;
      case '/admin/catalog':
        return <CategoriesLocationsPage />;
      case '/admin/status-labels':
        return <StatusLabelsPage />;
      case '/admin/locations':
        return <LocationTreePage />;
      case '/admin/audit-logs':
        return <AuditLogsPage />;
      case '/admin/settings':
        return <SystemSettingsPage />;

      case '/tech/alerts':
        return <AlertsPage />;
      case '/tech/maintenance':
        return <MaintenancePage />;
      case '/tech/maintenance/new':
        return <MaintenanceFormPage />;
      case '/tech/maintenance-types':
        return <MaintenanceTypesPage />;
      case '/tech/qr-generate':
        return <QrGeneratePage />;
      case '/tech/qr-print':
        return <QrPrintPage />;
      case '/tech/qr-scan':
        return <QrScanPage />;

      default:
        return (
          <div style={{ padding: '32px', color: '#475569' }}>
            <h3>Trang đang phát triển ({currentPath})</h3>
            <p>Tính năng này sẽ được hoàn thiện theo kế hoạch các ngày tiếp theo.</p>
          </div>
        );
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', fontFamily: 'system-ui, sans-serif' }}>
      <aside
        style={{
          width: '250px',
          background: '#0f172a',
          color: '#f8fafc',
          padding: '20px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          flexShrink: 0,
        }}
      >
        <div style={{ padding: '0 12px 16px', borderBottom: '1px solid #1e293b', marginBottom: '8px' }}>
          <div style={{ fontSize: '18px', fontWeight: '700', color: '#2dd4bf' }}>
            {role === 'TECHNICIAN' ? 'Guardly Tech' : 'Guardly Admin'}
          </div>
          <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>
            Vai trò: {role === 'TECHNICIAN' ? 'Kỹ thuật viên' : 'Quản trị viên'}
          </div>

          <div style={{ display: 'flex', gap: '6px', marginTop: '12px' }}>
            <button
              type="button"
              onClick={() => handleSwitchRole('ADMIN')}
              style={{
                flex: 1,
                padding: '6px',
                fontSize: '12px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: role === 'ADMIN' ? '#0f766e' : '#1e293b',
                color: '#fff',
              }}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => handleSwitchRole('TECHNICIAN')}
              style={{
                flex: 1,
                padding: '6px',
                fontSize: '12px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                background: role === 'TECHNICIAN' ? '#0f766e' : '#1e293b',
                color: '#fff',
              }}
            >
              Kỹ thuật viên
            </button>
          </div>
        </div>

        {menuItems.map((item) => {
          const isActive = currentPath === item.path;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavigate(item.path)}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: '8px',
                border: 'none',
                background: isActive ? '#0f766e' : 'transparent',
                color: isActive ? '#ffffff' : '#cbd5e1',
                fontWeight: isActive ? '600' : '400',
                fontSize: '14px',
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </aside>

      <main style={{ flex: 1, overflowX: 'auto' }}>
        {renderPage()}
      </main>
    </div>
  );
}

export default App;
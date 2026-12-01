import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { Breadcrumb } from '../components/common/Breadcrumb';
import { useData } from '../hooks/useData';

export function RoleLayout({
  menuItems = [],
  roleTitle,
  roleSubtitle,
  homePath,
  profilePath,
  extraRouteTitles = {},
}) {
  const { settings } = useData();
  const [collapsed, setCollapsed] = useState(Boolean(settings?.compactSidebarDefault));
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const currentInfo = useMemo(() => {
    const exact = menuItems.find((m) => m.path === location.pathname);
    if (exact) return { label: exact.label, parent: null };

    for (const [prefix, title] of Object.entries(extraRouteTitles)) {
      if (location.pathname.startsWith(prefix)) {
        return { label: title, parent: menuItems.find((m) => prefix.startsWith(m.path)) || null };
      }
    }
    return { label: roleTitle, parent: null };
  }, [location.pathname, menuItems, extraRouteTitles, roleTitle]);

  const breadcrumbItems = useMemo(() => {
    const items = [];
    if (currentInfo.parent) {
      items.push({ label: currentInfo.parent.label, to: currentInfo.parent.path });
    }
    items.push({ label: currentInfo.label });
    return items;
  }, [currentInfo]);

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      <Sidebar
        menuItems={menuItems}
        roleTitle={roleTitle}
        roleSubtitle={roleSubtitle}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          pageTitle={currentInfo.label}
          onOpenMobileMenu={() => setMobileOpen(true)}
          profilePath={profilePath}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {settings?.showBreadcrumb !== false && (
            <div className="mb-4 no-print">
              <Breadcrumb items={breadcrumbItems} homePath={homePath} />
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

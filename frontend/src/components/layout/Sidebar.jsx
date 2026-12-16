import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { SecuAMLogo } from '../../assets/icons/brandIcons';
import { getThemeConfig } from '../../utils/themeConfig';

export function Sidebar({
  menuItems = [],
  roleTitle,
  roleSubtitle,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  themeCode,
}) {
  const sidebarWidth = collapsed ? 'lg:w-20' : 'lg:w-64';
  const theme = getThemeConfig(themeCode);

  const navContent = (isMobile = false) => (
    <div className={`flex flex-col h-full select-none transition-colors duration-200 ${theme.sidebarBg}`}>
      {/* Brand header */}
      <div className={`h-16 px-4 flex items-center justify-between border-b ${theme.sidebarBorder} shrink-0`}>
        <div className="flex items-center gap-3 min-w-0">
          <SecuAMLogo className="w-9 h-9 shrink-0" />
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-white truncate">SecuAM</div>
              <div className={`text-[11px] font-medium truncate ${theme.sidebarSubtitle}`}>{roleTitle}</div>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className={`p-1.5 rounded-lg cursor-pointer lg:hidden ${theme.sidebarIconBtn}`}
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden lg:inline-flex p-1.5 rounded-lg transition-colors cursor-pointer ${theme.sidebarIconBtn}`}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Role banner */}
      {(!collapsed || isMobile) && roleSubtitle && (
        <div className={`mx-3 mt-3 px-3 py-2 rounded-lg border text-[11px] ${theme.sidebarBanner}`}>
          {roleSubtitle}
        </div>
      )}

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={isMobile ? onCloseMobile : undefined}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive ? theme.sidebarActive : theme.sidebarHover
                } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
              }
            >
              {Icon && <Icon className="w-4 h-4 shrink-0" />}
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              {(!collapsed || isMobile) && item.badge > 0 && (
                <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500 text-slate-950">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      {(!collapsed || isMobile) && (
        <div className={`p-4 border-t ${theme.sidebarBorder} text-[11px] ${theme.sidebarFooterMuted}`}>
          <div className={`font-semibold ${theme.sidebarFooterTitle}`}>SecuAM v2.0 Enterprise</div>
          <div className="mt-0.5">Quản lý Tài sản & An ninh</div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-all duration-200 ${sidebarWidth} no-print`}>
        <div className={`fixed top-0 left-0 bottom-0 z-30 transition-all duration-200 ${sidebarWidth}`}>
          {navContent(false)}
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/60" onClick={onCloseMobile} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">{navContent(true)}</div>
        </div>
      )}
    </>
  );
}

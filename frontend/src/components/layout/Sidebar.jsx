import { useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { SecuAMLogo } from '../../assets/icons/brandIcons';
import { getThemeConfig } from '../../utils/themeConfig';

export function Sidebar({
  menuItems = [],
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  themeCode,
}) {
  const sidebarWidth = collapsed ? 'lg:w-20' : 'lg:w-64';
  const theme = getThemeConfig(themeCode);

  const groupedMenus = useMemo(() => {
    const groups = [];
    const map = new Map();
    menuItems.forEach((item) => {
      const key = item.group || '';
      if (!map.has(key)) {
        const entry = { title: key, items: [] };
        map.set(key, entry);
        groups.push(entry);
      }
      map.get(key).items.push(item);
    });
    return groups;
  }, [menuItems]);

  const navContent = (isMobile = false) => (
    <div className={`flex flex-col h-full select-none transition-colors duration-200 ${theme.sidebarBg}`}>
      {/* Brand header */}
      <div className={`h-14 px-4 flex items-center justify-between border-b ${theme.sidebarBorder} shrink-0`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <SecuAMLogo className="w-8 h-8 shrink-0" />
          {(!collapsed || isMobile) && (
            <span className="text-sm font-bold tracking-tight text-white truncate">SecuAM</span>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className={`p-1.5 rounded-[3px] cursor-pointer lg:hidden ${theme.sidebarIconBtn}`}
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden lg:inline-flex p-1.5 rounded-[3px] transition-colors cursor-pointer ${theme.sidebarIconBtn}`}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Grouped navigation items */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groupedMenus.map((group) => (
          <div key={group.title || '_default'} className="space-y-0.5">
            {group.title && (!collapsed || isMobile) && (
              <div className={`px-3 pb-1 text-[11px] font-medium tracking-wide ${theme.sidebarGroupLabel}`}>
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={isMobile ? onCloseMobile : undefined}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-r-[3px] text-[13px] font-medium transition-colors ${
                      isActive ? theme.sidebarActive : theme.sidebarHover
                    } ${collapsed && !isMobile ? 'justify-center px-2 border-l-0 rounded-[3px]' : ''}`
                  }
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  {(!collapsed || isMobile) && item.badge > 0 && (
                    <span className="ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded-[2px] bg-amber-500 text-slate-950 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      {(!collapsed || isMobile) && (
        <div className={`px-4 py-3 border-t ${theme.sidebarBorder} text-[11px] ${theme.sidebarFooterMuted}`}>
          <div className={`font-semibold ${theme.sidebarFooterTitle}`}>SecuAM</div>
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

export const THEME_CONFIG = {
  'navy-blue': {
    id: 'navy-blue',
    pageBg: 'bg-slate-100',
    header: 'bg-white border-slate-200',
    sidebarBg: 'bg-[#0b1f3a] text-slate-100',
    sidebarBorder: 'border-slate-800/80',
    sidebarBanner: 'bg-slate-900/70 border-slate-800 text-slate-300',
    sidebarSubtitle: 'text-blue-300',
    sidebarHover: 'text-slate-300 hover:text-white hover:bg-slate-800/70',
    sidebarActive: 'bg-blue-600 text-white shadow-sm shadow-blue-950/40',
    sidebarIconBtn: 'text-slate-400 hover:text-white hover:bg-slate-800',
    sidebarFooterTitle: 'text-slate-300',
    sidebarFooterMuted: 'text-slate-400',
  },
  'slate-blue': {
    id: 'slate-blue',
    pageBg: 'bg-slate-200/70',
    header: 'bg-slate-50/95 border-slate-300 border-t-2 border-t-sky-600',
    sidebarBg: 'bg-slate-800 text-slate-100',
    sidebarBorder: 'border-slate-700/80',
    sidebarBanner: 'bg-slate-700/60 border-slate-600/80 text-slate-200',
    sidebarSubtitle: 'text-sky-300',
    sidebarHover: 'text-slate-200 hover:text-white hover:bg-slate-700/75',
    sidebarActive: 'bg-sky-600 text-white shadow-sm shadow-slate-950/30',
    sidebarIconBtn: 'text-slate-300 hover:text-white hover:bg-slate-700',
    sidebarFooterTitle: 'text-white',
    sidebarFooterMuted: 'text-slate-300',
  },
};

export function getThemeConfig(themeCode) {
  return THEME_CONFIG[themeCode] || THEME_CONFIG['navy-blue'];
}

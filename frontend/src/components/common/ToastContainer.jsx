import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const STYLE_BY_TYPE = {
  success: {
    wrap: 'bg-white border-emerald-200 text-slate-900',
    iconBg: 'bg-emerald-50 text-emerald-600',
    Icon: CheckCircle2,
  },
  error: {
    wrap: 'bg-white border-red-200 text-slate-900',
    iconBg: 'bg-red-50 text-red-600',
    Icon: AlertCircle,
  },
  warning: {
    wrap: 'bg-white border-amber-200 text-slate-900',
    iconBg: 'bg-amber-50 text-amber-600',
    Icon: AlertTriangle,
  },
  info: {
    wrap: 'bg-white border-blue-200 text-slate-900',
    iconBg: 'bg-blue-50 text-blue-600',
    Icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((item) => {
        const cfg = STYLE_BY_TYPE[item.type] || STYLE_BY_TYPE.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start gap-3 p-3 rounded-sm border shadow-md ${cfg.wrap}`}
            role="status"
          >
            <div className={`p-1.5 rounded-[3px] shrink-0 ${cfg.iconBg}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              {item.title && <div className="text-xs font-semibold text-slate-900">{item.title}</div>}
              <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.message}</div>
            </div>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

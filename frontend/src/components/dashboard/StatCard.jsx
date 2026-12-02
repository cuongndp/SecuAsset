
const TONE_MAP = {
  navy: { bg: 'bg-slate-900/5', text: 'text-slate-900', border: 'border-t-slate-900' },
  blue: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-t-blue-600' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-t-emerald-600' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-t-amber-500' },
  red: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-t-red-600' },
  slate: { bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-t-slate-500' },
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  const palette = TONE_MAP[tone] || TONE_MAP.blue;
  return (
    <div
      className={`bg-white rounded-xl border border-slate-200 border-t-4 ${palette.border} p-4 sm:p-5 shadow-xs hover:shadow-sm transition-shadow`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
          <p className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5">{value}</p>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${palette.bg} ${palette.text}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}

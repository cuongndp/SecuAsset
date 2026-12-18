
const TONE_MAP = {
  navy: { text: 'text-slate-700', border: 'border-l-slate-800' },
  blue: { text: 'text-blue-700', border: 'border-l-blue-600' },
  emerald: { text: 'text-emerald-700', border: 'border-l-emerald-600' },
  amber: { text: 'text-amber-600', border: 'border-l-amber-500' },
  red: { text: 'text-red-600', border: 'border-l-red-600' },
  slate: { text: 'text-slate-500', border: 'border-l-slate-400' },
};

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  const palette = TONE_MAP[tone] || TONE_MAP.blue;
  return (
    <div
      className={`bg-white rounded-sm border border-slate-200 border-l-2 ${palette.border} px-3.5 py-3`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{title}</p>
          <p className="text-xl font-semibold text-slate-900 tabular-nums mt-1">{value}</p>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {Icon && <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${palette.text}`} />}
      </div>
    </div>
  );
}

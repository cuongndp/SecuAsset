
const TONE_CLASSES = {
  navy: 'bg-slate-900 text-white border-slate-800',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

const DOT_CLASSES = {
  navy: 'bg-blue-400',
  blue: 'bg-blue-600',
  emerald: 'bg-emerald-600',
  amber: 'bg-amber-500',
  red: 'bg-red-600',
  indigo: 'bg-indigo-600',
  purple: 'bg-purple-600',
  slate: 'bg-slate-400',
};

export function Badge({ children, tone = 'slate', dot = false, className = '' }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.slate;
  const dotClass = DOT_CLASSES[tone] || DOT_CLASSES.slate;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[11px] leading-tight font-medium border whitespace-nowrap ${toneClass} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />}
      {children}
    </span>
  );
}

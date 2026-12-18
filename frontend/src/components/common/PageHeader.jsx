
export function PageHeader({ title, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 mb-4 border-b border-slate-200">
      <h1 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">{title}</h1>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

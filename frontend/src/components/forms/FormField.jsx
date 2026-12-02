export function FormField({ label, required, error, hint, children, className = '' }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label className="text-xs font-semibold text-slate-700">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error && <span className="text-xs text-red-600 font-medium">{error}</span>}
      {!error && hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

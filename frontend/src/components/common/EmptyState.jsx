import { Inbox } from 'lucide-react';

export function EmptyState({
  title = 'Không có dữ liệu phù hợp',
  description = 'Hãy thử thay đổi bộ lọc tìm kiếm hoặc thêm mới bản ghi.',
  icon,
  action,
}) {
  const Icon = icon || Inbox;
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

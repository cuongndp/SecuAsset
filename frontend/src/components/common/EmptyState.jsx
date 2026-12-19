import { Inbox } from 'lucide-react';

export function EmptyState({
  title = 'Không có dữ liệu phù hợp',
  description = 'Hãy thử thay đổi bộ lọc tìm kiếm hoặc thêm mới bản ghi.',
  icon,
  action,
}) {
  const Icon = icon || Inbox;
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6">
      <Icon className="w-8 h-8 text-slate-300 mb-2.5" />
      <h4 className="text-sm font-medium text-slate-700">{title}</h4>
      <p className="text-xs text-slate-500 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

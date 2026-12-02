import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Đang tải dữ liệu...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-2.5" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

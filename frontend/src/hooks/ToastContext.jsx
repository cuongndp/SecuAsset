import { useCallback, useState } from 'react';
import { ToastContext } from './contexts';

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'success', title = '') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type, title }]);
      setTimeout(() => {
        removeToast(id);
      }, 4200);
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (msg, title = 'Thành công') => addToast(msg, 'success', title),
    error: (msg, title = 'Có lỗi xảy ra') => addToast(msg, 'error', title),
    warning: (msg, title = 'Lưu ý') => addToast(msg, 'warning', title),
    info: (msg, title = 'Thông báo') => addToast(msg, 'info', title),
  };

  return (
    <ToastContext.Provider value={{ toasts, toast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

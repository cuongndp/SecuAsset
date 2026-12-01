import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ROLE_META } from '../utils/formatters';
import { LoadingState } from '../components/common/LoadingState';

export function ProtectedRoute({ allowedRoles = [] }) {
  const { isAuthenticated, currentUser, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <LoadingState message="Đang khôi phục phiên đăng nhập..." />
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    const fallbackPath = ROLE_META[currentUser.role]?.homePath || '/login';
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
}

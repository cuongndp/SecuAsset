import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Loader2, Lock, Server, ShieldCheck, User } from 'lucide-react';
import { SecuAMLogo } from '../../assets/icons/brandIcons';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { ROLE_META } from '../../utils/formatters';
import { LoadingState } from '../../components/common/LoadingState';

const DEMO_ACCOUNTS = [
  {
    role: 'ADMIN',
    label: 'Quản trị viên (Admin)',
    email: 'admin@secuam.com',
    password: '123456',
    desc: 'Quản lý tài khoản, phòng ban, danh mục, nhật ký & cấu hình',
    badgeClass: 'bg-slate-900 text-white',
  },
  {
    role: 'MANAGER',
    label: 'Quản lý tài sản (Manager)',
    email: 'manager@secuam.com',
    password: '123456',
    desc: 'Quản lý thiết bị, cấp phát, thu hồi, bảo trì, kiểm kê & báo cáo',
    badgeClass: 'bg-blue-700 text-white',
  },
  {
    role: 'EMPLOYEE',
    label: 'Nhân viên (Employee)',
    email: 'employee@secuam.com',
    password: '123456',
    desc: 'Xem thiết bị được cấp, xác nhận bàn giao & gửi báo hỏng',
    badgeClass: 'bg-emerald-700 text-white',
  },
];

export default function Login() {
  const { isAuthenticated, currentUser, isBootstrapping, loginWithApi, loginWithMock } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('api'); // 'api' | 'mock'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (isBootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <LoadingState message="Đang kiểm tra phiên đăng nhập..." />
      </div>
    );
  }

  if (isAuthenticated && currentUser) {
    const home = ROLE_META[currentUser.role]?.homePath || '/login';
    return <Navigate to={home} replace />;
  }

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setErrorMsg('');
    if (nextMode === 'mock') {
      setIdentifier('admin@secuam.com');
      setPassword('123456');
    } else {
      setIdentifier('');
      setPassword('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg(
        mode === 'api'
          ? 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.'
          : 'Vui lòng nhập đầy đủ Email và Mật khẩu.'
      );
      return;
    }

    if (mode === 'api') {
      if (identifier.trim().length < 3) {
        setErrorMsg('Tên đăng nhập phải có ít nhất 3 ký tự.');
        return;
      }
      if (password.length < 8) {
        setErrorMsg('Mật khẩu Backend yêu cầu tối thiểu 8 ký tự.');
        return;
      }

      setSubmitting(true);
      const result = await loginWithApi(identifier, password);
      setSubmitting(false);

      if (!result.ok) {
        setErrorMsg(result.message);
        toast.error(result.message, 'Đăng nhập thất bại');
        return;
      }

      const targetPath = ROLE_META[result.user.role]?.homePath || '/';
      toast.success(`Chào mừng ${result.user.fullName}! Phiên JWT đã được kích hoạt.`, 'Đăng nhập API thành công');
      navigate(targetPath, { replace: true });
      return;
    }

    const mockResult = loginWithMock(identifier, password);
    if (!mockResult.ok) {
      setErrorMsg(mockResult.message);
      toast.error(mockResult.message, 'Đăng nhập thất bại');
      return;
    }

    const targetPath = ROLE_META[mockResult.user.role]?.homePath || '/';
    toast.success(`Chào mừng ${mockResult.user.fullName} (Chế độ Demo Offline)!`);
    navigate(targetPath, { replace: true });
  };

  const handleQuickFill = (acc) => {
    setMode('mock');
    setIdentifier(acc.email);
    setPassword(acc.password);
    setErrorMsg('');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-[#0b1f3a] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <SecuAMLogo className="w-11 h-11" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">SecuAM</h1>
              <p className="text-xs text-blue-300 font-medium">Security Asset Management</p>
            </div>
          </div>

          <div className="mt-10 sm:mt-14 max-w-md">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-xs font-medium text-blue-200 mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              Nền tảng quản trị thiết bị an ninh tập trung
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
              Kiểm soát toàn diện vòng đời tài sản & thiết bị an ninh doanh nghiệp
            </h2>
            <p className="text-sm text-slate-300 mt-4 leading-relaxed">
              Tích hợp xác thực JWT + Refresh Token HttpOnly Cookie với Backend ASP.NET Core, tự động gia hạn phiên làm việc an toàn.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-slate-800 text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-2">
          <span>JWT + Refresh Token Cookie</span>
          <span>•</span>
          <span>3 Cổng vai trò độc lập</span>
          <span>•</span>
          <span>Proxy /api/auth</span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            {/* Mode Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => handleModeSwitch('api')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'api' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                Backend API
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('mock')}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === 'mock' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Demo Offline
              </button>
            </div>

            <div className="mb-5">
              <h3 className="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h3>
              <p className="text-xs text-slate-500 mt-1">
                {mode === 'api'
                  ? 'Kết nối trực tiếp /api/auth/login (cấp Access Token & HttpOnly Refresh Cookie).'
                  : 'Sử dụng tài khoản dữ liệu mẫu lưu trên trình duyệt để trải nghiệm nhanh.'}
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {mode === 'api' ? 'Tên đăng nhập (Username)' : 'Email đăng nhập'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={mode === 'api' ? 'text' : 'email'}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={mode === 'api' ? 'VD: admin' : 'name@secuam.com'}
                    autoComplete="username"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'api' ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'}
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
              </button>
            </form>
          </div>

          {/* Quick Demo Account Selector (visible in Mock mode or collapsible) */}
          {mode === 'mock' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-3">
                <KeyRound className="w-4 h-4 text-blue-700" />
                <span>Tài khoản Demo Offline (Nhấn để điền nhanh)</span>
              </div>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => handleQuickFill(acc)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      identifier === acc.email
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{acc.label}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${acc.badgeClass}`}>
                        {acc.role}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-blue-700 mt-1">
                      {acc.email} / {acc.password}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { SecuAMLogo } from '../../assets/icons/brandIcons';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { forgotPasswordApi, resetPasswordWithOtpApi } from '../../services/authService';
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
  const [viewMode, setViewMode] = useState('login'); // 'login' | 'forgot-step1' | 'forgot-step2'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryInfo, setRecoveryInfo] = useState('');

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
    setViewMode('login');
    setErrorMsg('');
    if (nextMode === 'mock') {
      setIdentifier('admin@secuam.com');
      setPassword('123456');
    } else {
      setIdentifier('');
      setPassword('');
    }
  };

  const openRecovery = () => {
    setErrorMsg('');
    setRecoveryInfo('');
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryIdentifier(mode === 'api' ? identifier : '');
    setViewMode('forgot-step1');
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (recoveryIdentifier.trim().length < 3) {
      setErrorMsg('Vui lòng nhập Tên đăng nhập hoặc Email hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPasswordApi(recoveryIdentifier);
      setRecoveryInfo(res.message);
      setViewMode('forgot-step2');
      toast.success(res.message);
    } catch (err) {
      setErrorMsg(err.message || 'Không thể gửi mã OTP.');
      toast.error(err.message || 'Không thể gửi mã OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetWithOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg('Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const msg = await resetPasswordWithOtpApi({
        identifier: recoveryIdentifier,
        otp: otpCode,
        newPassword,
        confirmPassword,
      });
      toast.success(msg);
      setIdentifier(recoveryIdentifier.trim());
      setPassword('');
      setViewMode('login');
      setRecoveryInfo('');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể đặt lại mật khẩu.');
      toast.error(err.message || 'Không thể đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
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
        setErrorMsg('Mật khẩu phải có ít nhất 8 ký tự.');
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
      toast.success(`Xin chào ${result.user.fullName}!`);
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
    toast.success(`Xin chào ${mockResult.user.fullName}!`);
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
      <div className="lg:w-[42%] bg-[#0b1f3a] text-white p-8 sm:p-11 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <SecuAMLogo className="w-10 h-10" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">SecuAM</h1>
              <p className="text-xs text-blue-300">Quản lý Tài sản & Thiết bị An ninh</p>
            </div>
          </div>

          <div className="mt-10 sm:mt-14 max-w-md">
            <h2 className="text-2xl font-bold leading-snug">
              Hệ thống Quản lý Tài sản Nội bộ
            </h2>
            <p className="text-sm text-slate-300 mt-3 leading-relaxed">
              Quản lý tập trung danh mục thiết bị an ninh, theo dõi tình trạng sử dụng và lịch sử bảo trì tại từng phòng ban.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-300 border-l-2 border-blue-500/60 pl-4">
              <li>Quản lý hồ sơ thiết bị, vị trí lưu trữ và mã QR</li>
              <li>Theo dõi cấp phát, thu hồi và điều chuyển giữa bộ phận</li>
              <li>Lập lịch bảo trì, tiếp nhận báo hỏng và kiểm kê định kỳ</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-slate-800 text-xs text-slate-400">
          SecuAM — Phần mềm Quản lý Tài sản & Thiết bị An ninh
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-4">
          <div className="bg-white rounded-sm border border-slate-200 shadow-sm p-6 sm:p-7">
            <div className="mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {viewMode === 'login' ? 'Đăng nhập hệ thống' : 'Khôi phục mật khẩu & mở khóa'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {viewMode === 'login'
                  ? mode === 'api'
                    ? 'Nhập tên đăng nhập và mật khẩu được cấp để tiếp tục.'
                    : 'Đang dùng chế độ dữ liệu mẫu ngoại tuyến. Chọn tài khoản bên dưới để vào nhanh.'
                  : viewMode === 'forgot-step1'
                    ? 'Nhập tên đăng nhập hoặc email để nhận mã OTP 6 chữ số.'
                    : 'Nhập mã OTP đã nhận qua email cùng mật khẩu mới để đặt lại và mở khóa tài khoản.'}
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-[3px] bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {errorMsg}
              </div>
            )}

            {recoveryInfo && viewMode === 'forgot-step2' && (
              <div className="mb-4 p-3 rounded-[3px] bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
                {recoveryInfo}
              </div>
            )}

            {viewMode === 'login' && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {mode === 'api' ? 'Tên đăng nhập' : 'Email'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={mode === 'api' ? 'text' : 'email'}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={mode === 'api' ? 'Nhập tên đăng nhập' : 'name@secuam.com'}
                      autoComplete="username"
                      className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">Mật khẩu</label>
                    {mode === 'api' && (
                      <button
                        type="button"
                        onClick={openRecovery}
                        className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        Quên mật khẩu / Mở khóa?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      autoComplete="current-password"
                      className="w-full pl-9 pr-10 py-2 text-sm bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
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
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[3px] bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>
              </form>
            )}

            {viewMode === 'forgot-step1' && (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tên đăng nhập hoặc Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={recoveryIdentifier}
                      onChange={(e) => setRecoveryIdentifier(e.target.value)}
                      placeholder="VD: admin hoặc ten@congty.com"
                      className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[3px] bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Đang gửi mã OTP...' : 'Gửi mã OTP qua Email'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('login');
                    setErrorMsg('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Quay lại đăng nhập
                </button>
              </form>
            )}

            {viewMode === 'forgot-step2' && (
              <form onSubmit={handleResetWithOtp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mã OTP (6 chữ số)
                  </label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Nhập 6 chữ số OTP"
                      className="w-full pl-9 pr-3.5 py-2 text-sm font-mono tracking-widest bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mật khẩu mới (tối thiểu 8 ký tự)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nhập mật khẩu mới"
                      className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-[3px] outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-[3px] bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Đang xử lý...' : 'Xác nhận đổi mật khẩu & mở khóa'}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSendOtp}
                    className="text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Gửi lại mã OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('login');
                      setErrorMsg('');
                    }}
                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Quay lại đăng nhập
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={() => handleModeSwitch(mode === 'api' ? 'mock' : 'api')}
                className="text-xs text-slate-500 hover:text-blue-700 cursor-pointer"
              >
                {mode === 'api'
                  ? 'Dùng thử nhanh với dữ liệu mẫu (không cần máy chủ)'
                  : 'Quay lại đăng nhập tài khoản hệ thống'}
              </button>
            </div>
          </div>

          {/* Quick Demo Account Selector (only when switched to mock mode) */}
          {mode === 'mock' && (
            <div className="bg-white rounded-sm border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-2.5">
                <KeyRound className="w-3.5 h-3.5 text-blue-700" />
                <span>Chọn tài khoản mẫu</span>
              </div>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => handleQuickFill(acc)}
                    className={`w-full text-left p-2.5 rounded-[3px] border transition-colors cursor-pointer ${
                      identifier === acc.email
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{acc.label}</span>
                      <span className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-semibold ${acc.badgeClass}`}>
                        {acc.role}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-blue-700 mt-0.5">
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

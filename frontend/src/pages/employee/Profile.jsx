import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, LogOut, Save, UserCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { ROLE_META } from '../../utils/formatters';

export default function EmployeeProfile() {
  const {
    currentUser,
    isApiSession,
    refreshProfileViaApi,
    updateProfileViaApi,
    changePasswordViaApi,
    logout,
  } = useAuth();
  const { departments, updateUser } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    refreshProfileViaApi()
      .then((fresh) => {
        if (!active || !fresh) return;
        setFullName(fresh.fullName || '');
        setEmail(fresh.email || '');
        setPhone(fresh.phone || '');
      })
      .catch(() => {
        // Giữ thông tin từ phiên hiện tại nếu lỗi mạng tạm thời
      });
    return () => {
      active = false;
    };
  }, [isApiSession, refreshProfileViaApi]);

  const departmentName = useMemo(
    () =>
      currentUser?.departmentName ||
      departments.find((d) => d.id === currentUser?.departmentId)?.name ||
      '—',
    [departments, currentUser]
  );

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Họ và tên không được để trống.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Email không hợp lệ.');
      return;
    }

    if (isApiSession) {
      setSavingProfile(true);
      try {
        const res = await updateProfileViaApi({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
        });
        if (res.user) {
          setFullName(res.user.fullName || '');
          setEmail(res.user.email || '');
          setPhone(res.user.phone || '');
        }
        toast.success(res.message || 'Đã cập nhật thông tin cá nhân.');
      } catch (err) {
        toast.error(err?.message || 'Không thể cập nhật thông tin cá nhân.');
      } finally {
        setSavingProfile(false);
      }
      return;
    }

    updateUser(
      currentUser.id,
      { fullName: fullName.trim(), email: email.trim(), phone: phone.trim() },
      currentUser
    );
    toast.success('Đã cập nhật thông tin cá nhân thành công.');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const minLen = isApiSession ? 8 : 6;

    if (!currentPassword) {
      toast.error('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPassword.length < minLen) {
      toast.error(`Mật khẩu mới phải có ít nhất ${minLen} ký tự.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Xác nhận mật khẩu mới không khớp.');
      return;
    }

    if (isApiSession) {
      setSavingPassword(true);
      try {
        const msg = await changePasswordViaApi({
          currentPassword,
          newPassword,
          confirmPassword,
        });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        toast.success(msg || 'Đổi mật khẩu thành công.');
      } catch (err) {
        toast.error(err?.message || 'Đổi mật khẩu thất bại.');
      } finally {
        setSavingPassword(false);
      }
      return;
    }

    if (currentPassword !== currentUser?.password) {
      toast.error('Mật khẩu hiện tại không đúng.');
      return;
    }
    updateUser(currentUser.id, { password: newPassword }, currentUser);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast.success('Đã đổi mật khẩu thành công (lưu trên phiên thử nghiệm LocalStorage).');
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Đã đăng xuất khỏi hệ thống.');
    navigate('/login');
  };

  const roleMeta = ROLE_META[currentUser?.role] || { label: 'Employee', tone: 'emerald' };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Thông tin Cá nhân"
        description={
          isApiSession
            ? 'Thông tin hồ sơ và đổi mật khẩu đang kết nối trực tiếp với Backend API (/api/auth).'
            : 'Xem thông tin tài khoản, cập nhật liên hệ cá nhân, đổi mật khẩu hoặc đăng xuất.'
        }
        actions={
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Info */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <UserCircle className="w-5 h-5 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Hồ sơ tài khoản</h3>
            </div>
            <Badge tone={roleMeta.tone}>{currentUser?.roleName || roleMeta.label}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div>
              <span className="text-slate-500">Mã nhân viên:</span>
              <div className="font-mono font-bold text-slate-900 mt-0.5">{currentUser?.employeeCode || '—'}</div>
            </div>
            <div>
              <span className="text-slate-500">Phòng ban:</span>
              <div className="font-semibold text-slate-900 mt-0.5">{departmentName}</div>
            </div>
            <div className="col-span-2">
              <span className="text-slate-500">Tên đăng nhập:</span>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {currentUser?.username ? `@${currentUser.username}` : currentUser?.email || '—'}
              </div>
            </div>
          </div>

          <FormField label="Họ và tên" required>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Email liên hệ">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@secuam.com"
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Số điện thoại liên hệ">
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Chức vụ">
            <input
              type="text"
              disabled
              value={currentUser?.position || ''}
              className={`${inputClassName()} bg-slate-100 text-slate-500`}
            />
          </FormField>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Lưu thông tin cá nhân
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 h-fit"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <KeyRound className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Đổi mật khẩu</h3>
          </div>

          <FormField label="Mật khẩu hiện tại" required>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={isApiSession ? 'Nhập mật khẩu hiện tại' : 'Mặc định: 123456'}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Mật khẩu mới" required>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={isApiSession ? 'Tối thiểu 8 ký tự' : 'Tối thiểu 6 ký tự'}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Nhập lại mật khẩu mới" required>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className={inputClassName()}
            />
          </FormField>

          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1f3a] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {savingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            Cập nhật mật khẩu
          </button>
        </form>
      </div>
    </div>
  );
}

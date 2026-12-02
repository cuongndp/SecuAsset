import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Save, UserCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { ROLE_META } from '../../utils/formatters';

export default function EmployeeProfile() {
  const { currentUser, logout } = useAuth();
  const { departments, updateUser } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const departmentName = useMemo(
    () =>
      currentUser?.departmentName ||
      departments.find((d) => d.id === currentUser?.departmentId)?.name ||
      '—',
    [departments, currentUser]
  );

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Họ và tên không được để trống.');
      return;
    }
    updateUser(
      currentUser.id,
      { fullName: fullName.trim(), phone: phone.trim() },
      currentUser
    );
    toast.success('Đã cập nhật thông tin cá nhân thành công.');
  };

  const handleChangePassword = (e) => {
    e.preventDefault();
    if (currentPassword !== currentUser?.password) {
      toast.error('Mật khẩu hiện tại không đúng.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    updateUser(currentUser.id, { password: newPassword }, currentUser);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    toast.success('Đã đổi mật khẩu thành công (lưu trên phiên thử nghiệm LocalStorage).');
  };

  const handleLogout = () => {
    logout();
    toast.info('Đã đăng xuất khỏi hệ thống.');
    navigate('/login');
  };

  const roleMeta = ROLE_META[currentUser?.role] || { label: 'Employee', tone: 'emerald' };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Thông tin Cá nhân"
        description="Xem thông tin tài khoản, cập nhật liên hệ cá nhân, đổi mật khẩu hoặc đăng xuất."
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
            <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div>
              <span className="text-slate-500">Mã nhân viên:</span>
              <div className="font-mono font-bold text-slate-900 mt-0.5">{currentUser?.employeeCode}</div>
            </div>
            <div>
              <span className="text-slate-500">Phòng ban:</span>
              <div className="font-semibold text-slate-900 mt-0.5">{departmentName}</div>
            </div>
            <div className="col-span-2">
              <span className="text-slate-500">Email đăng nhập:</span>
              <div className="font-semibold text-slate-900 mt-0.5">{currentUser?.email}</div>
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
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
              placeholder="Mặc định: 123456"
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Mật khẩu mới" required>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1f3a] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            Cập nhật mật khẩu
          </button>
        </form>
      </div>
    </div>
  );
}

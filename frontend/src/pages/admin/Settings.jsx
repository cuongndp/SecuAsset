import { useState } from 'react';
import { Bell, Monitor, RotateCcw, Save, Server, UserCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';

export default function AdminSettings() {
  const { currentUser } = useAuth();
  const { settings, updateSettings, resetAllDemoData } = useData();
  const { toast } = useToast();

  const [form, setForm] = useState(settings);

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.systemName.trim() || !form.supportEmail.trim()) {
      toast.error('Tên hệ thống và Email hỗ trợ không được để trống.');
      return;
    }
    updateSettings(form, currentUser);
    toast.success('Đã lưu cấu hình hệ thống thành công.');
  };

  const handleResetDemo = () => {
    resetAllDemoData();
    toast.info('Đã khôi phục toàn bộ dữ liệu mẫu về trạng thái mặc định.');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cấu hình Hệ thống"
        description="Thiết lập thông tin chung, giao diện hiển thị, cảnh báo tự động và thông tin quản trị viên."
        actions={
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Khôi phục dữ liệu mẫu
          </button>
        }
      />

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Thông tin hệ thống */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Server className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Thông tin hệ thống</h3>
          </div>
          <FormField label="Tên hệ thống" required>
            <input
              type="text"
              value={form.systemName}
              onChange={(e) => setForm({ ...form, systemName: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Mô tả / Khẩu hiệu">
            <input
              type="text"
              value={form.systemSubtitle}
              onChange={(e) => setForm({ ...form, systemSubtitle: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Đơn vị vận hành">
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Email hỗ trợ kỹ thuật" required>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className={inputClassName()}
              />
            </FormField>
            <FormField label="Múi giờ">
              <input
                type="text"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className={inputClassName()}
              />
            </FormField>
          </div>
        </div>

        {/* Cấu hình giao diện */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Monitor className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Cấu hình giao diện</h3>
          </div>
          <FormField label="Bảng màu chủ đạo">
            <select
              value={form.primaryTheme}
              onChange={(e) => setForm({ ...form, primaryTheme: e.target.value })}
              className={inputClassName()}
            >
              <option value="navy-blue">Xanh Navy & Xanh dương Doanh nghiệp (Mặc định)</option>
              <option value="slate-blue">Xám Slate & Xanh dương</option>
            </select>
          </FormField>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-sm font-medium text-slate-800">Hiển thị thanh điều hướng Breadcrumb</div>
              <div className="text-xs text-slate-500">Hiển thị đường dẫn phân cấp ở đầu mỗi trang nội dung</div>
            </div>
            <input
              type="checkbox"
              checked={form.showBreadcrumb}
              onChange={(e) => setForm({ ...form, showBreadcrumb: e.target.checked })}
              className="w-4 h-4 accent-blue-700"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-sm font-medium text-slate-800">Thu gọn Sidebar mặc định</div>
              <div className="text-xs text-slate-500">Ưu tiên không gian rộng cho bảng dữ liệu lớn</div>
            </div>
            <input
              type="checkbox"
              checked={form.compactSidebarDefault}
              onChange={(e) => setForm({ ...form, compactSidebarDefault: e.target.checked })}
              className="w-4 h-4 accent-blue-700"
            />
          </label>
        </div>

        {/* Cấu hình thông báo */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <Bell className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Cấu hình thông báo & Cảnh báo</h3>
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-sm font-medium text-slate-800">Thông báo sự cố qua Email</div>
              <div className="text-xs text-slate-500">Tự động gửi cảnh báo khi có phiếu báo hỏng khẩn cấp</div>
            </div>
            <input
              type="checkbox"
              checked={form.enableEmailNotification}
              onChange={(e) => setForm({ ...form, enableEmailNotification: e.target.checked })}
              className="w-4 h-4 accent-blue-700"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
            <div>
              <div className="text-sm font-medium text-slate-800">Hiển thị chuông thông báo trực tiếp</div>
              <div className="text-xs text-slate-500">Cập nhật thông báo bàn giao & sửa chữa trên thanh Header</div>
            </div>
            <input
              type="checkbox"
              checked={form.enableBrowserAlert}
              onChange={(e) => setForm({ ...form, enableBrowserAlert: e.target.checked })}
              className="w-4 h-4 accent-blue-700"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nhắc trước hết bảo hành (ngày)">
              <input
                type="number"
                value={form.warrantyAlertDays}
                onChange={(e) => setForm({ ...form, warrantyAlertDays: Number(e.target.value) })}
                className={inputClassName()}
              />
            </FormField>
            <FormField label="Nhắc trước lịch bảo trì (ngày)">
              <input
                type="number"
                value={form.maintenanceReminderDays}
                onChange={(e) => setForm({ ...form, maintenanceReminderDays: Number(e.target.value) })}
                className={inputClassName()}
              />
            </FormField>
          </div>
        </div>

        {/* Thông tin quản trị viên */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <UserCheck className="w-5 h-5 text-blue-700" />
            <h3 className="text-base font-bold text-slate-900">Thông tin Quản trị viên phụ trách</h3>
          </div>
          <FormField label="Họ tên Quản trị viên chính">
            <input
              type="text"
              value={form.adminContactName}
              onChange={(e) => setForm({ ...form, adminContactName: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Email liên hệ">
            <input
              type="email"
              value={form.adminContactEmail}
              onChange={(e) => setForm({ ...form, adminContactEmail: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Số điện thoại">
              <input
                type="text"
                value={form.adminContactPhone}
                onChange={(e) => setForm({ ...form, adminContactPhone: e.target.value })}
                className={inputClassName()}
              />
            </FormField>
            <FormField label="Thời gian hết phiên (phút)">
              <input
                type="number"
                value={form.sessionTimeoutMinutes}
                onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })}
                className={inputClassName()}
              />
            </FormField>
          </div>
        </div>

        <div className="lg:col-span-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow-xs cursor-pointer"
          >
            <Save className="w-4 h-4" />
            Lưu toàn bộ cấu hình
          </button>
        </div>
      </form>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Lock, Pencil, Plus, RefreshCw, Trash2, Unlock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getDepartmentsApi } from '../../services/departmentService';
import {
  createUserApi,
  deleteUserApi,
  getUserByIdApi,
  getUsersApi,
  updateUserApi,
  updateUserStatusApi,
} from '../../services/userService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import { ROLE_META, USER_STATUS_META } from '../../utils/formatters';

const EMPTY_FORM = {
  employeeCode: '',
  username: '',
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'EMPLOYEE',
  departmentId: '',
  phone: '',
  position: '',
  status: 'ACTIVE',
};

export default function AdminUsers() {
  const { currentUser, isApiSession } = useAuth();
  const { users, roles, departments, createUser, updateUser, toggleUserStatus, deleteUser } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [apiDepartments, setApiDepartments] = useState([]);
  const [apiUsers, setApiUsers] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const loadApiUsers = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getUsersApi({
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setApiUsers(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách tài khoản.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, roleFilter, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiUsers();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiUsers]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    getDepartmentsApi({ status: 'ALL' })
      .then((list) => {
        if (active) setApiDepartments(list);
      })
      .catch(() => {
        // Giữ fallback danh sách phòng ban rỗng nếu chưa có dữ liệu
      });
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const effectiveDepartments = isApiSession ? apiDepartments : departments;

  const departmentMap = useMemo(
    () => Object.fromEntries(effectiveDepartments.map((d) => [String(d.id), d.name])),
    [effectiveDepartments]
  );

  const filteredUsers = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchSearch =
        !kw ||
        u.fullName.toLowerCase().includes(kw) ||
        (u.username || '').toLowerCase().includes(kw) ||
        (u.email || '').toLowerCase().includes(kw) ||
        u.employeeCode.toLowerCase().includes(kw);
      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchStatus = statusFilter === 'ALL' || u.status === statusFilter;
      return matchSearch && matchRole && matchStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const tableData = isApiSession ? apiUsers : filteredUsers;

  const openCreateModal = () => {
    setEditingUser(null);
    const baseCount = isApiSession ? apiUsers.length : users.length;
    setForm({
      ...EMPTY_FORM,
      employeeCode: `SEC-${String(baseCount + 1).padStart(3, '0')}`,
      departmentId: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = async (user) => {
    setEditingUser(user);
    const fillFromUser = (u) => ({
      employeeCode: u.employeeCode || '',
      username: u.username || u.email?.split('@')[0] || '',
      fullName: u.fullName || '',
      email: u.email || '',
      password: u.password || '',
      confirmPassword: u.password || '',
      role: u.role || 'EMPLOYEE',
      departmentId: u.departmentId ? String(u.departmentId) : '',
      phone: u.phone || '',
      position: u.position || '',
      status: u.status || 'ACTIVE',
    });

    setForm(fillFromUser(user));
    setErrors({});
    setModalOpen(true);

    if (isApiSession) {
      try {
        const fresh = await getUserByIdApi(user.id);
        setEditingUser(fresh);
        setForm(fillFromUser(fresh));
      } catch {
        // Giữ dữ liệu hiện có trên bảng nếu lỗi mạng tạm thời
      }
    }
  };

  const validate = () => {
    const next = {};
    if (!form.employeeCode.trim()) next.employeeCode = 'Vui lòng nhập mã nhân viên.';
    if (!editingUser) {
      if (!form.username.trim() || form.username.trim().length < 3) {
        next.username = 'Tên đăng nhập tối thiểu 3 ký tự.';
      } else if (!/^[a-zA-Z0-9._]+$/.test(form.username.trim())) {
        next.username = 'Chỉ dùng chữ, số, dấu chấm và gạch dưới.';
      }
    }
    if (!form.fullName.trim()) next.fullName = 'Vui lòng nhập họ và tên.';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = 'Email không hợp lệ.';
    }
    if (!editingUser) {
      const minLen = isApiSession ? 8 : 6;
      if (form.password.length < minLen) {
        next.password = `Mật khẩu phải có ít nhất ${minLen} ký tự.`;
      }
      if (form.password !== form.confirmPassword) {
        next.confirmPassword = 'Mật khẩu nhập lại không khớp.';
      }
    }
    if (!form.departmentId && effectiveDepartments.length > 0) {
      next.departmentId = 'Vui lòng chọn phòng ban.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    if (editingUser) {
      if (isApiSession) {
        setSubmitting(true);
        try {
          const res = await updateUserApi(editingUser.id, form);
          toast.success(res.message || `Đã cập nhật tài khoản ${form.fullName}.`);
          setModalOpen(false);
          await loadApiUsers();
        } catch (err) {
          toast.error(err?.message || 'Cập nhật tài khoản thất bại.');
        } finally {
          setSubmitting(false);
        }
        return;
      }

      updateUser(
        editingUser.id,
        {
          employeeCode: form.employeeCode.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          role: form.role,
          departmentId: form.departmentId,
          phone: form.phone.trim(),
          position: form.position.trim(),
          status: form.status,
        },
        currentUser
      );
      toast.success(`Đã cập nhật tài khoản ${form.fullName}.`);
      setModalOpen(false);
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await createUserApi({
          role: form.role,
          username: form.username,
          password: form.password,
          confirmPassword: form.confirmPassword,
          fullName: form.fullName,
          employeeCode: form.employeeCode,
          departmentId: form.departmentId,
          position: form.position,
          email: form.email,
          phone: form.phone,
          status: form.status,
        });
        toast.success(res.message || `Đã tạo tài khoản ${form.username} thành công.`);
        setModalOpen(false);
        await loadApiUsers();
      } catch (err) {
        toast.error(err?.message || 'Tạo tài khoản thất bại.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    createUser(
      {
        ...form,
        employeeCode: form.employeeCode.trim(),
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim() || `${form.username.trim()}@secuam.com`,
      },
      currentUser
    );
    toast.success(`Đã tạo mới tài khoản ${form.fullName}.`);
    setModalOpen(false);
  };

  const currentNumericUserId = currentUser?.userId ?? currentUser?.id;

  const handleToggleLock = async (user) => {
    if (user.id === currentNumericUserId) {
      toast.warning('Không thể tự khóa tài khoản đang đăng nhập.');
      return;
    }

    if (isApiSession) {
      const isLockedState = user.status === 'LOCKED' || (user.failedLoginCount ?? 0) >= 5;
      const nextStatus = isLockedState ? 'ACTIVE' : 'LOCKED';
      try {
        const res = await updateUserStatusApi(user.id, nextStatus);
        toast.success(
          res.message ||
            (nextStatus === 'LOCKED'
              ? `Đã khóa tài khoản ${user.username}.`
              : `Đã mở khóa tài khoản ${user.username}.`)
        );
        await loadApiUsers();
      } catch (err) {
        toast.error(err?.message || 'Không thể cập nhật trạng thái tài khoản.');
      }
      return;
    }

    toggleUserStatus(user.id, currentUser);
    toast.success(
      user.status === 'ACTIVE'
        ? `Đã khóa tài khoản ${user.email}.`
        : `Đã mở khóa tài khoản ${user.email}.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isApiSession) {
      try {
        const msg = await deleteUserApi(deleteTarget.id);
        toast.success(msg || `Đã xóa tài khoản ${deleteTarget.username}.`);
        await loadApiUsers();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa tài khoản.');
      }
      return;
    }

    deleteUser(deleteTarget.id, currentUser);
    toast.success(`Đã xóa tài khoản ${deleteTarget.email}.`);
  };

  const columns = [
    {
      key: 'employeeCode',
      label: 'Mã NV',
      sortable: true,
      render: (row) => <span className="font-mono text-xs font-semibold text-slate-800">{row.employeeCode}</span>,
    },
    {
      key: 'fullName',
      label: 'Họ và tên / Tài khoản',
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.fullName}</div>
          <div className="text-xs text-slate-500">
            {row.username ? `@${row.username} • ` : ''}
            {row.email}
          </div>
        </div>
      ),
    },
    {
      key: 'departmentId',
      label: 'Phòng ban',
      sortable: true,
      sortValue: (r) => departmentMap[String(r.departmentId)] || '',
      render: (row) => (
        <div>
          <div className="text-xs font-medium text-slate-800">
            {row.departmentName || departmentMap[String(row.departmentId)] || 'Chưa phân bổ'}
          </div>
          <div className="text-[11px] text-slate-500">{row.position || '—'}</div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Vai trò',
      sortable: true,
      render: (row) => <Badge tone={ROLE_META[row.role]?.tone || 'blue'}>{row.role}</Badge>,
    },
    {
      key: 'status',
      label: 'Trạng thái',
      sortable: true,
      render: (row) => {
        if (row.status === 'ACTIVE' && (row.failedLoginCount ?? 0) >= 5) {
          return (
            <Badge tone="amber" dot>
              Khóa (sai MK 5 lần)
            </Badge>
          );
        }
        const meta = USER_STATUS_META[row.status] || USER_STATUS_META.ACTIVE;
        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: 'lastLogin',
      label: 'Đăng nhập gần nhất',
      render: (row) => <span className="text-xs text-slate-500">{row.lastLogin}</span>,
    },
    {
      key: 'actions',
      label: 'Thao tác',
      align: 'right',
      render: (row) => {
        const isLockedState = row.status === 'LOCKED' || (row.failedLoginCount ?? 0) >= 5;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="p-1.5 rounded-sm text-slate-600 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
              title="Chỉnh sửa"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleToggleLock(row)}
              className={`p-1.5 rounded-sm cursor-pointer ${
                !isLockedState
                  ? 'text-amber-600 hover:bg-amber-50'
                  : 'text-emerald-600 hover:bg-emerald-50'
              }`}
              title={!isLockedState ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
            >
              {!isLockedState ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (row.id === currentNumericUserId) {
                  toast.warning('Không thể xóa tài khoản đang đăng nhập.');
                  return;
                }
                setDeleteTarget(row);
              }}
              className="p-1.5 rounded-sm text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
              title="Xóa tài khoản"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Tài khoản Người dùng"
        description="Thêm mới, cập nhật thông tin, gán phòng ban và quản lý trạng thái tài khoản truy cập hệ thống."
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={loadApiUsers}
                disabled={loadingList}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm tài khoản
            </button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={tableData}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên, username, email, mã NV..."
        filters={
          <>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
            >
              <option value="ALL">Tất cả vai trò</option>
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.code}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </>
        }
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Chỉnh sửa tài khoản ${editingUser.fullName}` : 'Thêm tài khoản mới'}
        subtitle="Phân bổ vai trò và phòng ban cho nhân sự trong hệ thống."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="user-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-sm cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingUser ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã nhân viên" required error={errors.employeeCode}>
            <input
              type="text"
              value={form.employeeCode}
              onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
              className={inputClassName(Boolean(errors.employeeCode))}
            />
          </FormField>

          {!editingUser && (
            <FormField label="Tên đăng nhập (Username)" required error={errors.username}>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="VD: nguyenvana"
                className={inputClassName(Boolean(errors.username))}
              />
            </FormField>
          )}

          <FormField label="Họ và tên" required error={errors.fullName}>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className={inputClassName(Boolean(errors.fullName))}
            />
          </FormField>

          <FormField label="Email" error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@secuam.com"
              className={inputClassName(Boolean(errors.email))}
            />
          </FormField>

          {!editingUser && (
            <>
              <FormField label="Mật khẩu" required error={errors.password}>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={isApiSession ? 'Tối thiểu 8 ký tự' : 'Tối thiểu 6 ký tự'}
                  className={inputClassName(Boolean(errors.password))}
                />
              </FormField>

              <FormField label="Nhập lại mật khẩu" required error={errors.confirmPassword}>
                <input
                  type="password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="Nhập lại mật khẩu"
                  className={inputClassName(Boolean(errors.confirmPassword))}
                />
              </FormField>
            </>
          )}

          <FormField label="Vai trò hệ thống (RoleCode)" required>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={inputClassName()}
            >
              {roles.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Phòng ban trực thuộc" required={effectiveDepartments.length > 0} error={errors.departmentId}>
            <SearchableSelect
              value={form.departmentId}
              onChange={(val) => {
                setForm({ ...form, departmentId: val });
                if (errors.departmentId) setErrors((prev) => ({ ...prev, departmentId: '' }));
              }}
              hasError={Boolean(errors.departmentId)}
              placeholder="Chọn hoặc nhập tên phòng ban..."
              emptyMessage="Chưa có phòng ban (tùy chọn)"
              options={effectiveDepartments.map((d) => ({
                value: String(d.id),
                label: d.code ? `${d.code} — ${d.name}` : d.name,
                keywords: `${d.code || ''} ${d.name || ''}`,
              }))}
            />
          </FormField>

          <FormField label="Chức vụ">
            <input
              type="text"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              placeholder="VD: Chuyên viên an ninh"
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Số điện thoại">
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="0901234567"
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Trạng thái">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputClassName()}
            >
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa tài khoản"
        message={`Bạn có chắc muốn xóa tài khoản "${deleteTarget?.fullName}" (${deleteTarget?.email || deleteTarget?.username}) khỏi hệ thống?`}
      />
    </div>
  );
}

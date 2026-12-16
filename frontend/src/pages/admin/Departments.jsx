import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, Loader2, Pencil, Plus, RefreshCw, Trash2, Users, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  createDepartmentApi,
  deleteDepartmentApi,
  getDepartmentMembersApi,
  getDepartmentsApi,
  getManagerOptionsApi,
  updateDepartmentApi,
} from '../../services/departmentService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { LoadingState } from '../../components/common/LoadingState';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { ROLE_META, USER_STATUS_META } from '../../utils/formatters';

const EMPTY_FORM = {
  code: '',
  name: '',
  managerName: '',
  phone: '',
  location: '',
  description: '',
  status: 'ACTIVE',
};

export default function AdminDepartments() {
  const { currentUser, isApiSession } = useAuth();
  const { departments, users, createDepartment, updateDepartment, deleteDepartment } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [apiDepartments, setApiDepartments] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [viewMembersDept, setViewMembersDept] = useState(null);
  const [apiMembers, setApiMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [managerOptions, setManagerOptions] = useState([]);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [managerDropdownOpen, setManagerDropdownOpen] = useState(false);
  const [isFilteringManager, setIsFilteringManager] = useState(false);
  const managerBoxRef = useRef(null);

  const loadManagerOptions = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingManagers(true);
    try {
      const list = await getManagerOptionsApi();
      setManagerOptions(list);
    } catch {
      // Giữ im lặng nếu Backend chưa sẵn sàng hoặc thiếu quyền
    } finally {
      setLoadingManagers(false);
    }
  }, [isApiSession]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    getManagerOptionsApi()
      .then((list) => {
        if (active) setManagerOptions(list);
      })
      .catch(() => {
        // Giữ im lặng nếu Backend chưa sẵn sàng hoặc thiếu quyền
      });
    return () => {
      active = false;
    };
  }, [isApiSession]);

  useEffect(() => {
    if (!managerDropdownOpen) return undefined;
    const handleClickOutside = (e) => {
      if (managerBoxRef.current && !managerBoxRef.current.contains(e.target)) {
        setManagerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [managerDropdownOpen]);

  const loadApiDepartments = useCallback(async (force = false) => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getDepartmentsApi({ search, status: statusFilter, force: force === true });
      setApiDepartments(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách phòng ban từ API.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiDepartments();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiDepartments]);

  const mockFiltered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return departments.filter((d) => {
      const matchSearch =
        !kw ||
        d.code.toLowerCase().includes(kw) ||
        d.name.toLowerCase().includes(kw) ||
        d.managerName.toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || d.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [departments, search, statusFilter]);

  const tableData = isApiSession ? apiDepartments : mockFiltered;

  const openCreate = () => {
    setEditingDept(null);
    setForm({ ...EMPTY_FORM, code: `PB-${Math.floor(100 + Math.random() * 899)}` });
    setErrors({});
    setManagerDropdownOpen(false);
    setIsFilteringManager(false);
    setModalOpen(true);
    loadManagerOptions();
  };

  const openEdit = (dept) => {
    setEditingDept(dept);
    setForm({
      code: dept.code,
      name: dept.name,
      managerName: dept.managerName || '',
      phone: dept.phone || '',
      location: dept.location || '',
      description: dept.description || '',
      status: dept.status || 'ACTIVE',
    });
    setErrors({});
    setManagerDropdownOpen(false);
    setIsFilteringManager(false);
    setModalOpen(true);
    loadManagerOptions();
  };

  const openViewMembers = async (dept) => {
    setViewMembersDept(dept);
    if (!isApiSession) return;

    setLoadingMembers(true);
    setApiMembers([]);
    try {
      const list = await getDepartmentMembersApi(dept.id);
      setApiMembers(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách nhân sự.');
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.code.trim()) next.code = 'Vui lòng nhập mã phòng ban.';
    if (!form.name.trim()) next.name = 'Vui lòng nhập tên phòng ban.';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        if (editingDept) {
          const res = await updateDepartmentApi(editingDept.id, form);
          toast.success(res.message || `Đã cập nhật phòng ban ${form.name}.`);
        } else {
          const res = await createDepartmentApi(form);
          toast.success(res.message || `Đã thêm phòng ban ${form.name}.`);
        }
        setModalOpen(false);
        await loadApiDepartments();
      } catch (err) {
        toast.error(err?.message || 'Thao tác phòng ban thất bại.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (editingDept) {
      updateDepartment(editingDept.id, { ...form, code: form.code.trim().toUpperCase() }, currentUser);
      toast.success(`Đã cập nhật phòng ban ${form.name}.`);
    } else {
      createDepartment({ ...form, code: form.code.trim().toUpperCase() }, currentUser);
      toast.success(`Đã thêm phòng ban ${form.name}.`);
    }
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isApiSession) {
      try {
        const msg = await deleteDepartmentApi(deleteTarget.id);
        toast.success(msg || `Đã xóa phòng ban ${deleteTarget.name}.`);
        await loadApiDepartments();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa phòng ban.');
      }
      return;
    }

    deleteDepartment(deleteTarget.id, currentUser);
    toast.success(`Đã xóa phòng ban ${deleteTarget.name}.`);
  };

  const deptMembers = useMemo(() => {
    if (!viewMembersDept) return [];
    if (isApiSession) return apiMembers;
    return users.filter((u) => u.departmentId === viewMembersDept.id);
  }, [isApiSession, apiMembers, users, viewMembersDept]);

  const managerSource = useMemo(() => {
    if (isApiSession) return managerOptions;
    return users.filter((u) => u.status !== 'INACTIVE');
  }, [isApiSession, managerOptions, users]);

  const filteredManagers = useMemo(() => {
    const kw = form.managerName.trim().toLowerCase();
    if (!isFilteringManager || !kw) return managerSource;
    return managerSource.filter((u) =>
      [u.fullName, u.employeeCode, u.username, u.position, u.role]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(kw))
    );
  }, [form.managerName, isFilteringManager, managerSource]);

  const columns = [
    {
      key: 'code',
      label: 'Mã PB',
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-semibold text-slate-800">{r.code}</span>,
    },
    {
      key: 'name',
      label: 'Tên phòng ban',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.name}</div>
          <div className="text-xs text-slate-500">{r.location || '—'}</div>
        </div>
      ),
    },
    {
      key: 'managerName',
      label: 'Trưởng bộ phận',
      sortable: true,
      render: (r) => (
        <div>
          <div className="text-sm text-slate-800">{r.managerName || '—'}</div>
          <div className="text-xs text-slate-500">{r.phone || ''}</div>
        </div>
      ),
    },
    {
      key: 'memberCount',
      label: 'Nhân sự',
      align: 'center',
      render: (r) => {
        const count = isApiSession
          ? r.memberCount ?? 0
          : users.filter((u) => u.departmentId === r.id).length;
        return (
          <button
            type="button"
            onClick={() => openViewMembers(r)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            {count} nhân viên
          </button>
        );
      },
    },
    {
      key: 'status',
      label: 'Trạng thái',
      sortable: true,
      render: (r) => (
        <Badge tone={r.status === 'ACTIVE' ? 'emerald' : 'slate'} dot>
          {r.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Thao tác',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openViewMembers(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Xem danh sách nhân viên"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Chỉnh sửa"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            title="Xóa phòng ban"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Phòng ban"
        description={
          isApiSession
            ? 'Đang kết nối trực tiếp Backend API (/api/departments) với SQL Server.'
            : 'Quản lý cơ cấu phòng ban, người phụ trách và xem danh sách nhân viên trực thuộc.'
        }
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadApiDepartments(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                Tải lại
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm phòng ban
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
        searchPlaceholder="Tìm theo mã, tên phòng ban, trưởng bộ phận..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Tạm ngưng</option>
          </select>
        }
      />

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? `Chỉnh sửa ${editingDept.name}` : 'Thêm phòng ban mới'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="dept-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingDept ? 'Lưu thay đổi' : 'Thêm phòng ban'}
            </button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã phòng ban" required error={errors.code}>
            <input
              type="text"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className={inputClassName(Boolean(errors.code))}
            />
          </FormField>
          <FormField label="Tên phòng ban" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClassName(Boolean(errors.name))}
            />
          </FormField>
          <FormField label="Trưởng bộ phận">
            <div ref={managerBoxRef} className="relative">
              <div className="relative">
                <input
                  type="text"
                  value={form.managerName}
                  onFocus={() => {
                    setManagerDropdownOpen(true);
                    setIsFilteringManager(false);
                  }}
                  onChange={(e) => {
                    setForm({ ...form, managerName: e.target.value });
                    setIsFilteringManager(true);
                    setManagerDropdownOpen(true);
                  }}
                  placeholder="Tìm theo tên, mã NV hoặc chọn từ danh sách..."
                  className={`${inputClassName()} pr-14`}
                  autoComplete="off"
                />
                <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
                  {form.managerName && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm({ ...form, managerName: '' });
                        setIsFilteringManager(false);
                        setManagerDropdownOpen(true);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                      aria-label="Xóa trưởng bộ phận"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setManagerDropdownOpen((prev) => !prev);
                      setIsFilteringManager(false);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                    aria-label="Mở danh sách nhân sự"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${managerDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>
              </div>

              {managerDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto py-1">
                  {isApiSession && loadingManagers && managerSource.length === 0 ? (
                    <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-slate-500">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang tải danh sách nhân sự...
                    </div>
                  ) : filteredManagers.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-500">
                      Không tìm thấy nhân sự phù hợp. Bạn vẫn có thể giữ tên đã nhập.
                    </div>
                  ) : (
                    filteredManagers.map((u) => {
                      const selected =
                        form.managerName.trim().toLowerCase() === String(u.fullName || '').trim().toLowerCase();
                      const roleLabel = ROLE_META[u.role]?.label || u.role;
                      return (
                        <button
                          key={u.userId ?? u.id ?? u.username}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setForm({ ...form, managerName: u.fullName });
                            setIsFilteringManager(false);
                            setManagerDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-sm hover:bg-blue-50/70 transition-colors cursor-pointer ${
                            selected ? 'bg-blue-50 text-blue-800' : 'text-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{u.fullName}</div>
                            <div className="text-xs text-slate-500 truncate">
                              {u.employeeCode || u.username}
                              {u.position ? ` · ${u.position}` : ''}
                              {roleLabel ? ` · ${roleLabel}` : ''}
                            </div>
                          </div>
                          {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </FormField>
          <FormField label="Số điện thoại nội bộ">
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Vị trí làm việc">
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Trạng thái">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputClassName()}
            >
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm ngưng</option>
            </select>
          </FormField>
          <FormField label="Mô tả chức năng" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>

      {/* Department Members Modal */}
      <Modal
        isOpen={Boolean(viewMembersDept)}
        onClose={() => setViewMembersDept(null)}
        title={`Nhân sự thuộc ${viewMembersDept?.name || ''}`}
        subtitle={`Tổng cộng ${deptMembers.length} nhân viên đang trực thuộc phòng ban này`}
      >
        {loadingMembers ? (
          <LoadingState message="Đang tải danh sách nhân sự..." />
        ) : deptMembers.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Chưa có nhân viên nào thuộc phòng ban này.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {deptMembers.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {m.fullName} <span className="font-mono text-xs text-slate-400">({m.employeeCode})</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {m.email} • {m.position || 'Nhân viên'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={ROLE_META[m.role]?.tone || 'blue'}>{m.role}</Badge>
                  <Badge tone={USER_STATUS_META[m.status]?.tone || 'emerald'}>
                    {USER_STATUS_META[m.status]?.label}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Xóa phòng ban"
        message={`Bạn có chắc muốn xóa phòng ban "${deleteTarget?.name}"?`}
      />
    </div>
  );
}

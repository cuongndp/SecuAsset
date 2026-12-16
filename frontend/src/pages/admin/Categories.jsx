import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderKanban, Loader2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  createCategoryApi,
  deleteCategoryApi,
  getCategoriesApi,
  getCategoryByIdApi,
  updateCategoryApi,
} from '../../services/categoryService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';

const EMPTY_FORM = {
  code: '',
  name: '',
  prefix: '',
  depreciationYears: 5,
  description: '',
  status: 'ACTIVE',
};

export default function AdminCategories() {
  const { currentUser, isApiSession } = useAuth();
  const { categories, assets, createCategory, updateCategory, deleteCategory } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [apiCategories, setApiCategories] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadApiCategories = useCallback(async (force = false) => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getCategoriesApi({ search, status: statusFilter, force: force === true });
      setApiCategories(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách danh mục từ API.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiCategories();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiCategories]);

  const assetCountByCat = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      map[a.categoryId] = (map[a.categoryId] || 0) + 1;
    });
    return map;
  }, [assets]);

  const mockFiltered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return categories.filter((c) => {
      const matchSearch =
        !kw ||
        c.code.toLowerCase().includes(kw) ||
        c.name.toLowerCase().includes(kw) ||
        c.prefix.toLowerCase().includes(kw) ||
        (c.description || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [categories, search, statusFilter]);

  const tableData = isApiSession ? apiCategories : mockFiltered;

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, code: `DM-${Math.floor(100 + Math.random() * 899)}` });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = async (cat) => {
    const fillFromCat = (c) => ({
      code: c.code,
      name: c.name,
      prefix: c.prefix || '',
      depreciationYears: c.depreciationYears || 5,
      description: c.description || '',
      status: c.status || 'ACTIVE',
    });

    setEditing(cat);
    setForm(fillFromCat(cat));
    setErrors({});
    setModalOpen(true);

    if (isApiSession) {
      try {
        const fresh = await getCategoryByIdApi(cat.id);
        setEditing(fresh);
        setForm(fillFromCat(fresh));
      } catch {
        // Giữ dữ liệu hiện có trên bảng nếu lỗi mạng tạm thời
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.code.trim()) next.code = 'Vui lòng nhập mã danh mục.';
    if (!form.name.trim()) next.name = 'Vui lòng nhập tên danh mục.';
    if (!form.prefix.trim()) next.prefix = 'Vui lòng nhập tiền tố mã tài sản.';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    const payload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      prefix: form.prefix.trim().toUpperCase(),
      depreciationYears: Number(form.depreciationYears) || 5,
    };

    if (isApiSession) {
      setSubmitting(true);
      try {
        if (editing) {
          const res = await updateCategoryApi(editing.id, payload);
          toast.success(res.message || `Đã cập nhật danh mục ${payload.name}.`);
        } else {
          const res = await createCategoryApi(payload);
          toast.success(res.message || `Đã thêm danh mục ${payload.name}.`);
        }
        setModalOpen(false);
        await loadApiCategories();
      } catch (err) {
        toast.error(err?.message || 'Thao tác danh mục thất bại.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (editing) {
      updateCategory(editing.id, payload, currentUser);
      toast.success(`Đã cập nhật danh mục ${payload.name}.`);
    } else {
      createCategory(payload, currentUser);
      toast.success(`Đã thêm danh mục ${payload.name}.`);
    }
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (isApiSession) {
      try {
        const msg = await deleteCategoryApi(deleteTarget.id);
        toast.success(msg || `Đã xóa danh mục ${deleteTarget.name}.`);
        await loadApiCategories();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa danh mục.');
      }
      return;
    }

    if (assetCountByCat[deleteTarget.id] > 0) {
      toast.warning('Không thể xóa danh mục đang có tài sản gắn với nó.');
      return;
    }
    deleteCategory(deleteTarget.id, currentUser);
    toast.success(`Đã xóa danh mục ${deleteTarget.name}.`);
  };

  const getCount = (r) => (isApiSession ? r.assetCount ?? 0 : assetCountByCat[r.id] || 0);

  const columns = [
    {
      key: 'code',
      label: 'Mã danh mục',
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-semibold text-slate-800">{r.code}</span>,
    },
    {
      key: 'name',
      label: 'Tên danh mục tài sản',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <FolderKanban className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-slate-900">{r.name}</div>
            <div className="text-xs text-slate-500 line-clamp-1">{r.description || '—'}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'prefix',
      label: 'Tiền tố mã',
      render: (r) => <Badge tone="navy">{r.prefix}</Badge>,
    },
    {
      key: 'assetCount',
      label: 'Số lượng tài sản',
      align: 'center',
      sortable: true,
      sortValue: (r) => getCount(r),
      render: (r) => (
        <span className="inline-flex items-center justify-center min-w-[36px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 text-xs font-bold">
          {getCount(r)}
        </span>
      ),
    },
    {
      key: 'depreciationYears',
      label: 'Khấu hao',
      align: 'center',
      render: (r) => <span className="text-xs text-slate-600">{r.depreciationYears} năm</span>,
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (r) => (
        <Badge tone={r.status === 'ACTIVE' ? 'emerald' : 'slate'} dot>
          {r.status === 'ACTIVE' ? 'Đang dùng' : 'Ngưng dùng'}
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
            title="Xóa danh mục"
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
        title="Quản lý Danh mục Tài sản"
        description={
          isApiSession
            ? 'Đang kết nối trực tiếp Backend API (/api/categories) với SQL Server.'
            : 'Thiết lập nhóm thiết bị an ninh chuẩn hóa và theo dõi số lượng tài sản thực tế theo từng danh mục.'
        }
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadApiCategories(true)}
                disabled={loadingList}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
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
              Thêm danh mục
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
        searchPlaceholder="Tìm theo mã, tên danh mục..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang dùng</option>
            <option value="INACTIVE">Ngưng dùng</option>
          </select>
        }
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật danh mục ${editing.name}` : 'Thêm danh mục tài sản'}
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
              form="cat-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Thêm danh mục'}
            </button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã danh mục" required error={errors.code}>
            <input
              type="text"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className={inputClassName(Boolean(errors.code))}
            />
          </FormField>
          <FormField label="Tiền tố mã thiết bị" required error={errors.prefix}>
            <input
              type="text"
              value={form.prefix}
              onChange={(e) => setForm({ ...form, prefix: e.target.value })}
              placeholder="VD: CAM, NVR, FIR"
              className={inputClassName(Boolean(errors.prefix))}
            />
          </FormField>
          <FormField label="Tên danh mục" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClassName(Boolean(errors.name))}
            />
          </FormField>
          <FormField label="Số năm khấu hao">
            <input
              type="number"
              min="1"
              max="50"
              value={form.depreciationYears}
              onChange={(e) => setForm({ ...form, depreciationYears: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Trạng thái" className="sm:col-span-2">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputClassName()}
            >
              <option value="ACTIVE">Đang sử dụng</option>
              <option value="INACTIVE">Ngưng sử dụng</option>
            </select>
          </FormField>
          <FormField label="Mô tả chi tiết" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Xóa danh mục tài sản"
        message={`Bạn có chắc muốn xóa danh mục "${deleteTarget?.name}"?`}
      />
    </div>
  );
}

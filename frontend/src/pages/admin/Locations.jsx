import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, MapPin, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  createLocationApi,
  deleteLocationApi,
  getLocationByIdApi,
  getLocationsApi,
  updateLocationApi,
} from '../../services/locationService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';

const AREA_TYPES = ['Khu vực giám sát', 'Phòng điều hành', 'Phòng kỹ thuật', 'Kho lưu trữ', 'Văn phòng'];

const EMPTY_FORM = {
  code: '',
  name: '',
  building: '',
  floor: '',
  room: '',
  areaType: 'Khu vực giám sát',
  capacity: 20,
  description: '',
  status: 'ACTIVE',
};

export default function AdminLocations() {
  const { currentUser, isApiSession } = useAuth();
  const { locations, assets, createLocation, updateLocation, deleteLocation } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [apiLocations, setApiLocations] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadApiLocations = useCallback(async (force = false) => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getLocationsApi({
        search,
        areaType: areaFilter,
        status: statusFilter,
        force: force === true,
      });
      setApiLocations(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách vị trí từ API.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, areaFilter, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiLocations();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiLocations]);

  const assetCountByLoc = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      map[a.locationId] = (map[a.locationId] || 0) + 1;
    });
    return map;
  }, [assets]);

  const mockFiltered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return locations.filter((l) => {
      const matchSearch =
        !kw ||
        l.code.toLowerCase().includes(kw) ||
        l.name.toLowerCase().includes(kw) ||
        (l.building || '').toLowerCase().includes(kw) ||
        (l.room || '').toLowerCase().includes(kw);
      const matchArea = areaFilter === 'ALL' || l.areaType === areaFilter;
      const matchStatus = statusFilter === 'ALL' || l.status === statusFilter;
      return matchSearch && matchArea && matchStatus;
    });
  }, [locations, search, areaFilter, statusFilter]);

  const tableData = isApiSession ? apiLocations : mockFiltered;

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, code: `VT-${Math.floor(100 + Math.random() * 899)}` });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = async (loc) => {
    const fillFromLoc = (l) => ({
      code: l.code,
      name: l.name,
      building: l.building || '',
      floor: l.floor || '',
      room: l.room || '',
      areaType: l.areaType || 'Khu vực giám sát',
      capacity: l.capacity || 20,
      description: l.description || '',
      status: l.status || 'ACTIVE',
    });

    setEditing(loc);
    setForm(fillFromLoc(loc));
    setErrors({});
    setModalOpen(true);

    if (isApiSession) {
      try {
        const fresh = await getLocationByIdApi(loc.id);
        setEditing(fresh);
        setForm(fillFromLoc(fresh));
      } catch {
        // Giữ dữ liệu hiện có trên bảng nếu lỗi mạng tạm thời
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.code.trim()) next.code = 'Vui lòng nhập mã vị trí.';
    if (!form.name.trim()) next.name = 'Vui lòng nhập tên vị trí.';
    if (!form.building.trim()) next.building = 'Vui lòng nhập tòa nhà / khu vực.';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    const payload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      capacity: Number(form.capacity) || 20,
    };

    if (isApiSession) {
      setSubmitting(true);
      try {
        if (editing) {
          const res = await updateLocationApi(editing.id, payload);
          toast.success(res.message || `Đã cập nhật vị trí ${payload.name}.`);
        } else {
          const res = await createLocationApi(payload);
          toast.success(res.message || `Đã thêm vị trí ${payload.name}.`);
        }
        setModalOpen(false);
        await loadApiLocations();
      } catch (err) {
        toast.error(err?.message || 'Thao tác vị trí thất bại.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (editing) {
      updateLocation(editing.id, payload, currentUser);
      toast.success(`Đã cập nhật vị trí ${payload.name}.`);
    } else {
      createLocation(payload, currentUser);
      toast.success(`Đã thêm vị trí ${payload.name}.`);
    }
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    if (isApiSession) {
      try {
        const msg = await deleteLocationApi(deleteTarget.id);
        toast.success(msg || `Đã xóa vị trí ${deleteTarget.name}.`);
        await loadApiLocations();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa vị trí.');
      }
      return;
    }

    if (assetCountByLoc[deleteTarget.id] > 0) {
      toast.warning('Không thể xóa vị trí đang có thiết bị đặt tại đây.');
      return;
    }
    deleteLocation(deleteTarget.id, currentUser);
    toast.success(`Đã xóa vị trí ${deleteTarget.name}.`);
  };

  const getCount = (r) => (isApiSession ? r.assetCount ?? 0 : assetCountByLoc[r.id] || 0);

  const columns = [
    {
      key: 'code',
      label: 'Mã vị trí',
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-semibold text-slate-800">{r.code}</span>,
    },
    {
      key: 'name',
      label: 'Khu vực / Phòng đặt thiết bị',
      sortable: true,
      render: (r) => {
        const sub = [r.building, r.floor, r.room].filter(Boolean).join(' • ');
        return (
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-slate-900">{r.name}</div>
              <div className="text-xs text-slate-500">{sub || '—'}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'areaType',
      label: 'Loại khu vực',
      render: (r) => <Badge tone={r.areaType === 'Kho lưu trữ' ? 'emerald' : 'blue'}>{r.areaType || '—'}</Badge>,
    },
    {
      key: 'assetsCount',
      label: 'Thiết bị đang đặt',
      align: 'center',
      sortable: true,
      sortValue: (r) => getCount(r),
      render: (r) => (
        <span className="text-xs font-bold text-slate-800">
          {getCount(r)} / {r.capacity}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Trạng thái',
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
            title="Xóa vị trí"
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
        title="Quản lý Vị trí & Khu vực Lưu trữ"
        description={
          isApiSession
            ? 'Đang kết nối trực tiếp Backend API (/api/locations) với SQL Server.'
            : 'Quản lý khu vực lưu trữ kho, tòa nhà, tầng và phòng lắp đặt thiết bị an ninh.'
        }
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadApiLocations(true)}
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
              Thêm vị trí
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
        searchPlaceholder="Tìm theo mã, tên vị trí, tòa nhà, phòng..."
        filters={
          <>
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
            >
              <option value="ALL">Tất cả loại khu vực</option>
              {AREA_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Hoạt động</option>
              <option value="INACTIVE">Tạm ngưng</option>
            </select>
          </>
        }
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa vị trí ${editing.code}` : 'Thêm vị trí / khu vực lưu trữ'}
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
              form="loc-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Lưu thay đổi' : 'Thêm vị trí'}
            </button>
          </>
        }
      >
        <form id="loc-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã vị trí" required error={errors.code}>
            <input
              type="text"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className={inputClassName(Boolean(errors.code))}
            />
          </FormField>
          <FormField label="Tên vị trí hiển thị" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClassName(Boolean(errors.name))}
            />
          </FormField>
          <FormField label="Tòa nhà / Khuôn viên" required error={errors.building}>
            <input
              type="text"
              value={form.building}
              onChange={(e) => setForm({ ...form, building: e.target.value })}
              className={inputClassName(Boolean(errors.building))}
            />
          </FormField>
          <FormField label="Tầng / Khu vực">
            <input
              type="text"
              value={form.floor}
              onChange={(e) => setForm({ ...form, floor: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Phòng / Trạm cụ thể">
            <input
              type="text"
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Phân loại khu vực">
            <select
              value={form.areaType}
              onChange={(e) => setForm({ ...form, areaType: e.target.value })}
              className={inputClassName()}
            >
              {AREA_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Sức chứa thiết bị">
            <input
              type="number"
              min="1"
              max="10000"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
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
          <FormField label="Mô tả chi tiết" className="sm:col-span-2">
            <textarea
              rows={2}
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
        title="Xóa vị trí lưu trữ"
        message={`Bạn có chắc muốn xóa vị trí "${deleteTarget?.name}"?`}
      />
    </div>
  );
}

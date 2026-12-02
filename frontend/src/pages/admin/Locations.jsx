import { useMemo, useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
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
  const { currentUser } = useAuth();
  const { locations, assets, createLocation, updateLocation, deleteLocation } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);

  const assetCountByLoc = useMemo(() => {
    const map = {};
    assets.forEach((a) => {
      map[a.locationId] = (map[a.locationId] || 0) + 1;
    });
    return map;
  }, [assets]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return locations.filter((l) => {
      const matchSearch =
        !kw ||
        l.code.toLowerCase().includes(kw) ||
        l.name.toLowerCase().includes(kw) ||
        l.building.toLowerCase().includes(kw) ||
        l.room.toLowerCase().includes(kw);
      const matchArea = areaFilter === 'ALL' || l.areaType === areaFilter;
      return matchSearch && matchArea;
    });
  }, [locations, search, areaFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, code: `VT-${Math.floor(100 + Math.random() * 899)}` });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (loc) => {
    setEditing(loc);
    setForm({
      code: loc.code,
      name: loc.name,
      building: loc.building,
      floor: loc.floor,
      room: loc.room,
      areaType: loc.areaType,
      capacity: loc.capacity || 20,
      description: loc.description || '',
      status: loc.status || 'ACTIVE',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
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

    if (editing) {
      updateLocation(editing.id, payload, currentUser);
      toast.success(`Đã cập nhật vị trí ${payload.name}.`);
    } else {
      createLocation(payload, currentUser);
      toast.success(`Đã thêm vị trí ${payload.name}.`);
    }
    setModalOpen(false);
  };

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
      render: (r) => (
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-slate-900">{r.name}</div>
            <div className="text-xs text-slate-500">
              {r.building} • {r.floor} • {r.room}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'areaType',
      label: 'Loại khu vực',
      render: (r) => <Badge tone={r.areaType === 'Kho lưu trữ' ? 'emerald' : 'blue'}>{r.areaType}</Badge>,
    },
    {
      key: 'assetsCount',
      label: 'Thiết bị đang đặt',
      align: 'center',
      sortable: true,
      sortValue: (r) => assetCountByLoc[r.id] || 0,
      render: (r) => (
        <span className="text-xs font-bold text-slate-800">
          {assetCountByLoc[r.id] || 0} / {r.capacity}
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
        description="Quản lý khu vực lưu trữ kho, tòa nhà, tầng và phòng lắp đặt thiết bị an ninh."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm vị trí
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã, tên vị trí, tòa nhà, phòng..."
        filters={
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
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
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
        onConfirm={() => {
          if (deleteTarget) {
            if (assetCountByLoc[deleteTarget.id] > 0) {
              toast.warning('Không thể xóa vị trí đang có thiết bị đặt tại đây.');
              return;
            }
            deleteLocation(deleteTarget.id, currentUser);
            toast.success(`Đã xóa vị trí ${deleteTarget.name}.`);
          }
        }}
        title="Xóa vị trí lưu trữ"
        message={`Bạn có chắc muốn xóa vị trí "${deleteTarget?.name}"?`}
      />
    </div>
  );
}

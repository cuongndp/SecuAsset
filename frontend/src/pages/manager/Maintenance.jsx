import { useMemo, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Wrench } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  formatCurrencyVND,
  formatDateVN,
  getTodayISO,
  MAINTENANCE_STATUS_META,
} from '../../utils/formatters';

export default function ManagerMaintenance() {
  const { currentUser } = useAuth();
  const { assets, maintenanceSchedules, createMaintenance, updateMaintenance } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState({
    assetId: '',
    title: '',
    type: 'PREVENTIVE',
    scheduledDate: getTodayISO(),
    technician: 'Phạm Quốc Bảo',
    cost: 0,
    status: 'SCHEDULED',
    notes: '',
  });

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return maintenanceSchedules.filter((m) => {
      const asset = assetMap[m.assetId];
      const matchSearch =
        !kw ||
        m.code.toLowerCase().includes(kw) ||
        m.title.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || m.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [maintenanceSchedules, search, statusFilter, assetMap]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      assetId: assets.find((a) => a.status !== 'DISPOSED')?.id || '',
      title: '',
      type: 'PREVENTIVE',
      scheduledDate: getTodayISO(),
      technician: 'Phạm Quốc Bảo',
      cost: 500000,
      status: 'SCHEDULED',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      assetId: item.assetId,
      title: item.title,
      type: item.type,
      scheduledDate: item.scheduledDate,
      technician: item.technician,
      cost: item.cost,
      status: item.status,
      notes: item.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.assetId || !form.title.trim()) {
      toast.error('Vui lòng chọn thiết bị và nhập nội dung bảo trì.');
      return;
    }

    if (editing) {
      updateMaintenance(
        editing.id,
        {
          title: form.title.trim(),
          type: form.type,
          scheduledDate: form.scheduledDate,
          technician: form.technician.trim(),
          cost: Number(form.cost) || 0,
          status: form.status,
          notes: form.notes.trim(),
        },
        currentUser
      );
      toast.success(`Đã cập nhật phiếu bảo trì ${editing.code}.`);
    } else {
      createMaintenance(
        {
          ...form,
          title: form.title.trim(),
          cost: Number(form.cost) || 0,
          notes: form.notes.trim(),
        },
        currentUser
      );
      toast.success('Đã tạo lịch bảo trì thiết bị thành công.');
    }
    setModalOpen(false);
  };

  const columns = [
    {
      key: 'code',
      label: 'Mã phiếu',
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.code}</span>,
    },
    {
      key: 'assetId',
      label: 'Thiết bị & Nội dung',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-semibold text-slate-900">{r.title}</div>
            <div className="text-xs text-slate-500">
              {asset?.code} — {asset?.name}
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      label: 'Loại',
      render: (r) => (
        <Badge tone={r.type === 'PREVENTIVE' ? 'blue' : 'amber'}>
          {r.type === 'PREVENTIVE' ? 'Định kỳ' : 'Sửa chữa'}
        </Badge>
      ),
    },
    {
      key: 'scheduledDate',
      label: 'Ngày thực hiện',
      sortable: true,
      render: (r) => (
        <div className="text-xs">
          <div className="text-slate-700">Lịch: {formatDateVN(r.scheduledDate)}</div>
          {r.completedDate && <div className="text-emerald-700">Xong: {formatDateVN(r.completedDate)}</div>}
        </div>
      ),
    },
    {
      key: 'cost',
      label: 'Chi phí',
      align: 'right',
      sortable: true,
      render: (r) => <span className="text-xs font-bold text-slate-900">{formatCurrencyVND(r.cost)}</span>,
    },
    {
      key: 'status',
      label: 'Trạng thái',
      render: (r) => {
        const meta = MAINTENANCE_STATUS_META[r.status] || MAINTENANCE_STATUS_META.SCHEDULED;
        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      label: 'Thao tác',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          {r.status !== 'COMPLETED' && (
            <button
              type="button"
              onClick={() => {
                updateMaintenance(r.id, { status: 'COMPLETED' }, currentUser);
                toast.success(`Đã hoàn thành bảo trì ${r.code}.`);
              }}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer"
              title="Đánh dấu hoàn thành"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Cập nhật nội dung & chi phí"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bảo trì & Sửa chữa Thiết bị"
        description="Lập kế hoạch bảo dưỡng định kỳ, ghi nhận chi phí sửa chữa và lưu lịch sử bảo trì thiết bị."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tạo lịch bảo trì
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã phiếu, thiết bị, nội dung..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            {Object.entries(MAINTENANCE_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        }
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật phiếu bảo trì ${editing.code}` : 'Tạo lịch bảo trì / sửa chữa'}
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
              form="mnt-form"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              {editing ? 'Lưu cập nhật' : 'Tạo lịch bảo trì'}
            </button>
          </>
        }
      >
        <form id="mnt-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Thiết bị" required className="sm:col-span-2">
            <select
              disabled={Boolean(editing)}
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className={inputClassName()}
            >
              {assets
                .filter((a) => a.status !== 'DISPOSED')
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
            </select>
          </FormField>

          <FormField label="Nội dung bảo trì / sửa chữa" required className="sm:col-span-2">
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Vệ sinh cảm biến, thay ắc quy UPS..."
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Loại bảo trì">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className={inputClassName()}
            >
              <option value="PREVENTIVE">Bảo trì định kỳ</option>
              <option value="CORRECTIVE">Sửa chữa khắc phục</option>
            </select>
          </FormField>

          <FormField label="Trạng thái">
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputClassName()}
            >
              <option value="SCHEDULED">Đã lên lịch</option>
              <option value="IN_PROGRESS">Đang thực hiện</option>
              <option value="COMPLETED">Hoàn thành</option>
              <option value="OVERDUE">Quá hạn</option>
            </select>
          </FormField>

          <FormField label="Ngày dự kiến">
            <input
              type="date"
              value={form.scheduledDate}
              onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Chi phí dự kiến / thực tế (VND)">
            <input
              type="number"
              min="0"
              step="50000"
              value={form.cost}
              onChange={(e) => setForm({ ...form, cost: e.target.value })}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Kỹ thuật viên phụ trách" className="sm:col-span-2">
            <input
              type="text"
              value={form.technician}
              onChange={(e) => setForm({ ...form, technician: e.target.value })}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Ghi chú kết quả sửa chữa" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

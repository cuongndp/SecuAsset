import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Pencil, Plus, RefreshCw, Wrench } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getAssetsApi } from '../../services/assetService';
import {
  createMaintenanceApi,
  getMaintenanceApi,
  updateMaintenanceApi,
} from '../../services/maintenanceService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import {
  formatCurrencyVND,
  formatDateVN,
  getTodayISO,
  MAINTENANCE_STATUS_META,
} from '../../utils/formatters';

export default function ManagerMaintenance() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, maintenanceSchedules, createMaintenance, updateMaintenance } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [apiAssets, setApiAssets] = useState([]);
  const [apiSchedules, setApiSchedules] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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

  const loadApiAssets = useCallback(async () => {
    if (!isApiSession) return;
    try {
      const list = await getAssetsApi();
      setApiAssets(list);
    } catch {
      // Bỏ qua nếu không tải được danh sách thiết bị
    }
  }, [isApiSession]);

  const loadApiSchedules = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getMaintenanceApi({ search, status: statusFilter });
      setApiSchedules(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách bảo trì.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiAssets();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiAssets]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiSchedules();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiSchedules]);

  const assetsList = isApiSession ? apiAssets : assets;
  const assetMap = useMemo(
    () => Object.fromEntries(assetsList.map((a) => [String(a.id), a])),
    [assetsList]
  );

  const filtered = useMemo(() => {
    if (isApiSession) return apiSchedules;
    const kw = search.trim().toLowerCase();
    return maintenanceSchedules.filter((m) => {
      const asset = assetMap[String(m.assetId)];
      const matchSearch =
        !kw ||
        m.code.toLowerCase().includes(kw) ||
        m.title.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || m.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [isApiSession, apiSchedules, maintenanceSchedules, search, statusFilter, assetMap]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      assetId: '',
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.assetId || !form.title.trim()) {
      toast.error('Vui lòng chọn thiết bị và nhập nội dung bảo trì.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        if (editing) {
          await updateMaintenanceApi(editing.id, {
            title: form.title.trim(),
            type: form.type,
            scheduledDate: form.scheduledDate,
            technician: form.technician.trim(),
            cost: Number(form.cost) || 0,
            status: form.status,
            notes: form.notes.trim(),
          });
          toast.success(`Đã cập nhật phiếu bảo trì ${editing.code}.`);
        } else {
          const created = await createMaintenanceApi({
            ...form,
            title: form.title.trim(),
            cost: Number(form.cost) || 0,
            notes: form.notes.trim(),
          });
          toast.success(`Đã tạo lịch bảo trì ${created.code} thành công.`);
        }
        setModalOpen(false);
        await loadApiSchedules();
      } catch (err) {
        toast.error(err?.message || 'Không thể lưu lịch bảo trì.');
      } finally {
        setSubmitting(false);
      }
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

  const handleQuickComplete = async (item) => {
    if (isApiSession) {
      try {
        await updateMaintenanceApi(item.id, { status: 'COMPLETED' });
        toast.success(`Đã hoàn thành bảo trì ${item.code}.`);
        await loadApiSchedules();
      } catch (err) {
        toast.error(err?.message || 'Không thể hoàn thành phiếu bảo trì.');
      }
      return;
    }
    updateMaintenance(item.id, { status: 'COMPLETED' }, currentUser);
    toast.success(`Đã hoàn thành bảo trì ${item.code}.`);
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
        const asset = assetMap[String(r.assetId)];
        return (
          <div>
            <div className="font-semibold text-slate-900">{r.title}</div>
            <div className="text-xs text-slate-500">
              {r.assetCode || asset?.code} — {r.assetName || asset?.name}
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
              onClick={() => handleQuickComplete(r)}
              className="p-1.5 rounded-sm text-emerald-600 hover:bg-emerald-50 cursor-pointer"
              title="Đánh dấu hoàn thành"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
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
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={() => {
                  loadApiAssets();
                  loadApiSchedules();
                }}
                disabled={loadingList}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo lịch bảo trì
            </button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={filtered}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã phiếu, thiết bị, nội dung..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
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
        onClose={() => !submitting && setModalOpen(false)}
        title={editing ? `Cập nhật phiếu bảo trì ${editing.code}` : 'Tạo lịch bảo trì / sửa chữa'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="mnt-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
              {editing ? 'Lưu cập nhật' : 'Tạo lịch bảo trì'}
            </button>
          </>
        }
      >
        <form id="mnt-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Thiết bị" required className="sm:col-span-2">
            <SearchableSelect
              disabled={Boolean(editing)}
              value={form.assetId}
              onChange={(val) => setForm({ ...form, assetId: val })}
              placeholder="Nhập mã hoặc tên thiết bị cần bảo trì..."
              emptyMessage="Không có thiết bị khả dụng"
              options={assetsList
                .filter((a) => a.status !== 'DISPOSED')
                .map((a) => ({
                  value: a.id,
                  label: `${a.code} — ${a.name}`,
                  sublabel: [a.brand, a.model, a.serialNumber].filter(Boolean).join(' • '),
                  keywords: `${a.code} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''}`,
                }))}
            />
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

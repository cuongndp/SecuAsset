import { useMemo, useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { formatDateVN } from '../../utils/formatters';

export default function ManagerAssetTransfers() {
  const { currentUser } = useAuth();
  const { assets, locations, departments, transfers, transferAsset } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const transferableAssets = useMemo(() => assets.filter((a) => a.status !== 'DISPOSED'), [assets]);
  const [form, setForm] = useState({
    assetId: '',
    toLocationId: '',
    toDepartmentId: '',
    reason: '',
  });

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);
  const deptMap = useMemo(() => Object.fromEntries(departments.map((d) => [d.id, d.name])), [departments]);

  const filteredTransfers = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return transfers.filter((trf) => {
      const asset = assetMap[trf.assetId];
      return (
        !kw ||
        trf.code.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw) ||
        trf.reason.toLowerCase().includes(kw)
      );
    });
  }, [transfers, search, assetMap]);

  const openModal = () => {
    const first = transferableAssets[0];
    setForm({
      assetId: first?.id || '',
      toLocationId: locations.find((l) => l.id !== first?.locationId)?.id || locations[0]?.id || '',
      toDepartmentId: first?.departmentId || departments[0]?.id || '',
      reason: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.assetId || !form.toLocationId || !form.reason.trim()) {
      toast.error('Vui lòng chọn thiết bị, vị trí mới và nhập lý do điều chuyển.');
      return;
    }
    transferAsset(form, currentUser);
    toast.success('Đã ghi nhận điều chuyển tài sản và cập nhật vị trí mới.');
    setModalOpen(false);
  };

  const selectedAsset = assetMap[form.assetId];

  const columns = [
    {
      key: 'code',
      label: 'Số phiếu',
      render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.code}</span>,
    },
    {
      key: 'assetId',
      label: 'Thiết bị điều chuyển',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-semibold text-slate-900">{asset?.name || r.assetId}</div>
            <div className="text-xs font-mono text-slate-500">{asset?.code}</div>
          </div>
        );
      },
    },
    {
      key: 'fromLocationId',
      label: 'Từ vị trí / phòng ban',
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-700">{locMap[r.fromLocationId] || '—'}</div>
          <div className="text-slate-400">{deptMap[r.fromDepartmentId] || 'Kho trung tâm'}</div>
        </div>
      ),
    },
    {
      key: 'toLocationId',
      label: 'Đến vị trí / phòng ban',
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-blue-700">{locMap[r.toLocationId] || '—'}</div>
          <div className="text-slate-500">{deptMap[r.toDepartmentId] || '—'}</div>
        </div>
      ),
    },
    {
      key: 'transferDate',
      label: 'Ngày thực hiện',
      render: (r) => <span className="text-xs text-slate-600">{formatDateVN(r.transferDate)}</span>,
    },
    {
      key: 'reason',
      label: 'Lý do điều chuyển',
      render: (r) => <span className="text-xs text-slate-600">{r.reason}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Điều chuyển Tài sản"
        description="Thay đổi vị trí lắp đặt hoặc phòng ban quản lý thiết bị và lưu đầy đủ lịch sử luân chuyển."
        actions={
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tạo lệnh điều chuyển
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={filteredTransfers}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo số phiếu, mã thiết bị, lý do..."
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Điều chuyển vị trí / phòng ban tài sản"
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
              form="transfer-form"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Xác nhận điều chuyển
            </button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Chọn thiết bị cần điều chuyển" required>
            <select
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className={inputClassName()}
            >
              {transferableAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
          </FormField>

          {selectedAsset && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <strong>Vị trí hiện tại:</strong> {locMap[selectedAsset.locationId] || '—'} •{' '}
              <strong>Phòng ban:</strong> {deptMap[selectedAsset.departmentId] || 'Kho trung tâm'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Vị trí mới" required>
              <select
                value={form.toLocationId}
                onChange={(e) => setForm({ ...form, toLocationId: e.target.value })}
                className={inputClassName()}
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Phòng ban tiếp nhận">
              <select
                value={form.toDepartmentId}
                onChange={(e) => setForm({ ...form, toDepartmentId: e.target.value })}
                className={inputClassName()}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Lý do điều chuyển" required>
            <textarea
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="VD: Tăng cường giám sát khu vực sảnh B, tái bố trí hạ tầng mạng..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

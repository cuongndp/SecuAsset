import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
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
  ASSET_STATUS_META,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function ManagerAssetReturns() {
  const { currentUser } = useAuth();
  const { assets, users, locations, returns, returnAsset } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [returnTarget, setReturnTarget] = useState(null);
  const [conditionAfterReturn, setConditionAfterReturn] = useState('IN_STOCK');
  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('');

  const assignedAssets = useMemo(
    () => assets.filter((a) => Boolean(a.assignedUserId) && a.status !== 'DISPOSED'),
    [assets]
  );

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.fullName])), [users]);
  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);

  const filteredAssigned = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return assignedAssets.filter((a) => {
      const holder = userMap[a.assignedUserId] || '';
      return (
        !kw ||
        a.code.toLowerCase().includes(kw) ||
        a.name.toLowerCase().includes(kw) ||
        holder.toLowerCase().includes(kw)
      );
    });
  }, [assignedAssets, search, userMap]);

  const openReturnModal = (asset) => {
    setReturnTarget(asset);
    setConditionAfterReturn('IN_STOCK');
    setLocationId(locations.find((l) => l.areaType === 'Kho lưu trữ')?.id || locations[0]?.id || '');
    setReason(
      asset.handoverStatus === 'PENDING_RETURN'
        ? 'Thu hồi theo đề nghị trả thiết bị từ nhân viên'
        : ''
    );
  };

  const handleConfirmReturn = (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error('Vui lòng nhập lý do thu hồi tài sản.');
      return;
    }
    returnAsset(
      {
        assetId: returnTarget.id,
        conditionAfterReturn,
        locationId,
        reason: reason.trim(),
      },
      currentUser
    );
    toast.success(`Đã thu hồi tài sản ${returnTarget.code} thành công.`);
    setReturnTarget(null);
  };

  const assignedColumns = [
    {
      key: 'code',
      label: 'Tài sản đang cấp phát',
      sortable: true,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.name}</div>
          <div className="text-xs font-mono text-blue-700">{r.code}</div>
        </div>
      ),
    },
    {
      key: 'assignedUserId',
      label: 'Người đang giữ',
      render: (r) => <span className="font-medium text-slate-800">{userMap[r.assignedUserId] || '—'}</span>,
    },
    {
      key: 'assignedDate',
      label: 'Ngày cấp phát',
      render: (r) => <span className="text-xs text-slate-600">{formatDateVN(r.assignedDate)}</span>,
    },
    {
      key: 'handoverStatus',
      label: 'Tình trạng bàn giao',
      render: (r) => {
        const meta = HANDOVER_STATUS_META[r.handoverStatus] || HANDOVER_STATUS_META.CONFIRMED;
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'actions',
      label: 'Thao tác',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => openReturnModal(r)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Thu hồi
        </button>
      ),
    },
  ];

  const historyColumns = [
    {
      key: 'code',
      label: 'Mã phiếu',
      render: (r) => <span className="font-mono text-xs font-bold text-slate-800">{r.code}</span>,
    },
    {
      key: 'assetId',
      label: 'Tài sản',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-medium text-slate-900">{asset?.name || r.assetId}</div>
            <div className="text-xs font-mono text-slate-500">{asset?.code}</div>
          </div>
        );
      },
    },
    {
      key: 'returnedBy',
      label: 'Thu hồi từ',
      render: (r) => <span className="text-xs font-medium text-slate-700">{r.returnedBy}</span>,
    },
    {
      key: 'conditionAfterReturn',
      label: 'Tình trạng sau thu hồi',
      render: (r) => {
        const meta = ASSET_STATUS_META[r.conditionAfterReturn] || ASSET_STATUS_META.IN_STOCK;
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'returnDate',
      label: 'Ngày thu hồi',
      render: (r) => <span className="text-xs text-slate-500">{formatDateVN(r.returnDate)}</span>,
    },
    {
      key: 'reason',
      label: 'Lý do thu hồi',
      render: (r) => <span className="text-xs text-slate-600">{r.reason}</span>,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Thu hồi Tài sản"
        description="Theo dõi thiết bị đang cấp phát, tiếp nhận đề nghị trả thiết bị từ nhân viên và lưu lịch sử thu hồi về kho."
      />

      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          1. Danh sách tài sản đang được cấp phát ({filteredAssigned.length})
        </h3>
        <DataTable
          columns={assignedColumns}
          data={filteredAssigned}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo mã tài sản, tên thiết bị, người đang giữ..."
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">
          2. Lịch sử thu hồi tài sản ({returns.length})
        </h3>
        <DataTable columns={historyColumns} data={returns} />
      </div>

      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Thu hồi tài sản ${returnTarget?.code || ''}`}
        subtitle={returnTarget?.name}
        footer={
          <>
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="return-form"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Xác nhận thu hồi
            </button>
          </>
        }
      >
        <form id="return-form" onSubmit={handleConfirmReturn} className="space-y-4">
          <FormField label="Tình trạng thiết bị sau khi thu hồi" required>
            <select
              value={conditionAfterReturn}
              onChange={(e) => setConditionAfterReturn(e.target.value)}
              className={inputClassName()}
            >
              <option value="IN_STOCK">Hoạt động tốt — Nhập lại kho (Trong kho)</option>
              <option value="MAINTENANCE">Cần kiểm tra / bảo dưỡng (Đang bảo trì)</option>
              <option value="BROKEN">Hư hỏng (Bị hỏng)</option>
              <option value="DISPOSED">Hỏng nặng / Thanh lý (Đã thanh lý)</option>
            </select>
          </FormField>

          <FormField label="Vị trí lưu kho sau thu hồi">
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className={inputClassName()}
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Lý do thu hồi" required>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Nhân viên chuyển công tác, thay thế thiết bị mới, hết nhu cầu sử dụng..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

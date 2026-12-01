import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, QrCode, RotateCcw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { QRCodeDisplay } from '../../components/common/QRCodeDisplay';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  ASSET_STATUS_META,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeMyAssets() {
  const { currentUser } = useAuth();
  const { assets, categories, locations, confirmAssetHandover, requestAssetReturn } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [qrAsset, setQrAsset] = useState(null);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);
  const locationMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const myAssets = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (a.assignedUserId !== currentUser?.id) return false;
      const matchSearch =
        !kw ||
        a.code.toLowerCase().includes(kw) ||
        a.name.toLowerCase().includes(kw) ||
        a.serialNumber.toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [assets, currentUser, search, statusFilter]);

  const handleConfirmReceive = (asset) => {
    confirmAssetHandover(asset.id, currentUser);
    toast.success(`Đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
  };

  const handleSubmitReturn = (e) => {
    e.preventDefault();
    if (!returnReason.trim()) {
      toast.error('Vui lòng nhập lý do trả thiết bị.');
      return;
    }
    requestAssetReturn(returnTarget.id, returnReason.trim(), currentUser);
    toast.success(`Đã gửi đề nghị trả tài sản ${returnTarget.code} cho Quản lý.`);
    setReturnTarget(null);
    setReturnReason('');
  };

  const columns = [
    {
      key: 'code',
      label: 'Thiết bị được cấp',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-3 min-w-[220px]">
          <img
            src={r.image}
            alt={r.name}
            className="w-12 h-9 object-cover rounded-lg border border-slate-200 shrink-0"
          />
          <div>
            <button
              type="button"
              onClick={() => navigate(`/employee/my-assets/${r.id}`)}
              className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
            >
              {r.name}
            </button>
            <div className="text-xs font-mono text-blue-700">{r.code}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'categoryId',
      label: 'Danh mục & Vị trí',
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{categoryMap[r.categoryId] || '—'}</div>
          <div className="text-slate-500">{locationMap[r.locationId] || '—'}</div>
        </div>
      ),
    },
    {
      key: 'assignedDate',
      label: 'Ngày nhận',
      sortable: true,
      render: (r) => <span className="text-xs text-slate-600">{formatDateVN(r.assignedDate)}</span>,
    },
    {
      key: 'status',
      label: 'Tình trạng thiết bị',
      render: (r) => {
        const meta = ASSET_STATUS_META[r.status] || ASSET_STATUS_META.IN_USE;
        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: 'handoverStatus',
      label: 'Bàn giao',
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
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setQrAsset(r)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            title="Xem mã QR"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/employee/my-assets/${r.id}`)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Xem chi tiết & lịch sử bàn giao"
          >
            <Eye className="w-4 h-4" />
          </button>
          {r.handoverStatus === 'PENDING_CONFIRM' && (
            <button
              type="button"
              onClick={() => handleConfirmReceive(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              title="Xác nhận đã nhận thiết bị"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Nhận
            </button>
          )}
          {r.handoverStatus === 'CONFIRMED' && (
            <button
              type="button"
              onClick={() => {
                setReturnTarget(r);
                setReturnReason('');
              }}
              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
              title="Đề nghị trả tài sản"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tài sản của tôi"
        description="Danh sách tài sản và thiết bị an ninh đang được bàn giao cho bạn quản lý, sử dụng."
      />

      <DataTable
        columns={columns}
        data={myAssets}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã, tên thiết bị, serial..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
          >
            <option value="ALL">Tất cả tình trạng</option>
            {Object.entries(ASSET_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        }
      />

      {/* QR Modal */}
      <Modal
        isOpen={Boolean(qrAsset)}
        onClose={() => setQrAsset(null)}
        title={`Mã QR thiết bị ${qrAsset?.code || ''}`}
        subtitle={qrAsset?.name}
        size="sm"
      >
        {qrAsset && (
          <div className="flex flex-col items-center text-center space-y-3">
            <QRCodeDisplay
              value={`SECUAM|${qrAsset.code}|${qrAsset.serialNumber}`}
              size={170}
              label={qrAsset.code}
            />
            <p className="text-xs text-slate-500">Serial: {qrAsset.serialNumber}</p>
          </div>
        )}
      </Modal>

      {/* Request Return Modal */}
      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Đề nghị trả thiết bị ${returnTarget?.code || ''}`}
        subtitle={returnTarget?.name}
        size="md"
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
              form="emp-return-form"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Gửi xác nhận trả
            </button>
          </>
        }
      >
        <form id="emp-return-form" onSubmit={handleSubmitReturn} className="space-y-4">
          <FormField label="Lý do trả lại thiết bị" required>
            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="VD: Hoàn thành ca trực / dự án, chuyển vị trí công tác..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

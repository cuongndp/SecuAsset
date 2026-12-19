import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, Loader2, QrCode, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  confirmEmployeeHandoverApi,
  getEmployeeAssetsApi,
  requestEmployeeReturnApi,
} from '../../services/employeeService';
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
  const { currentUser, isApiSession } = useAuth();
  const { assets, categories, locations, confirmAssetHandover, requestAssetReturn } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [apiAssets, setApiAssets] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [qrAsset, setQrAsset] = useState(null);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const loadApiAssets = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getEmployeeAssetsApi({ search, status: statusFilter });
      setApiAssets(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách tài sản của bạn.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiAssets();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiAssets]);

  const categoryMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories]);
  const locationMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const offlineAssets = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return assets
      .filter((a) => {
        if (a.assignedUserId !== currentUser?.id) return false;
        const matchSearch =
          !kw ||
          a.code.toLowerCase().includes(kw) ||
          a.name.toLowerCase().includes(kw) ||
          a.serialNumber.toLowerCase().includes(kw);
        const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
        return matchSearch && matchStatus;
      })
      .map((a) => ({
        ...a,
        categoryName: categoryMap[a.categoryId] || '—',
        locationName: locationMap[a.locationId] || '—',
      }));
  }, [assets, currentUser, search, statusFilter, categoryMap, locationMap]);

  const myAssets = isApiSession ? apiAssets : offlineAssets;

  const handleConfirmReceive = async (asset) => {
    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await confirmEmployeeHandoverApi(asset.id);
        toast.success(res.message || `Đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
        await loadApiAssets();
      } catch (err) {
        toast.error(err?.message || 'Không thể xác nhận bàn giao thiết bị.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    confirmAssetHandover(asset.id, currentUser);
    toast.success(`Đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
  };

  const handleSubmitReturn = async (e) => {
    e.preventDefault();
    if (!returnReason.trim()) {
      toast.error('Vui lòng nhập lý do trả thiết bị.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await requestEmployeeReturnApi(returnTarget.id, returnReason.trim());
        toast.success(res.message || `Đã gửi đề nghị trả tài sản ${returnTarget.code}.`);
        setReturnTarget(null);
        setReturnReason('');
        await loadApiAssets();
      } catch (err) {
        toast.error(err?.message || 'Không thể gửi đề nghị trả tài sản.');
      } finally {
        setSubmitting(false);
      }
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
            className="w-12 h-9 object-cover rounded-sm border border-slate-200 shrink-0"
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
      key: 'categoryName',
      label: 'Danh mục & Vị trí',
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{r.categoryName || '—'}</div>
          <div className="text-slate-500">{r.locationName || '—'}</div>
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
            className="p-1.5 rounded-sm text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            title="Xem mã QR"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/employee/my-assets/${r.id}`)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Xem chi tiết & lịch sử bàn giao"
          >
            <Eye className="w-4 h-4" />
          </button>
          {r.handoverStatus === 'PENDING_CONFIRM' && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleConfirmReceive(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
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
              className="p-1.5 rounded-sm text-amber-600 hover:bg-amber-50 cursor-pointer"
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
        actions={
          isApiSession ? (
            <button
              type="button"
              onClick={loadApiAssets}
              disabled={loadingList}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        data={myAssets}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã, tên thiết bị, serial..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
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
              value={qrAsset.qrValue || `SECUAM|${qrAsset.code}|${qrAsset.serialNumber}`}
              size={170}
              label={qrAsset.code}
            />
            <p className="text-xs text-slate-500">Serial: {qrAsset.serialNumber || '—'}</p>
          </div>
        )}
      </Modal>

      {/* Request Return Modal */}
      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => !submitting && setReturnTarget(null)}
        title={`Đề nghị trả thiết bị ${returnTarget?.code || ''}`}
        subtitle={returnTarget?.name}
        size="md"
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setReturnTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="emp-return-form"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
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

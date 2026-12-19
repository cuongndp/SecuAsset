import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  confirmEmployeeHandoverApi,
  getEmployeeAssetsApi,
  requestEmployeeReturnApi,
} from '../../services/employeeService';
import { getRepairRequestsApi } from '../../services/repairRequestService';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingState } from '../../components/common/LoadingState';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  formatDateVN,
  HANDOVER_STATUS_META,
  REQUEST_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeMyRequests() {
  const { currentUser, isApiSession } = useAuth();
  const {
    assets,
    locations,
    repairRequests,
    confirmAssetHandover,
    requestAssetReturn,
  } = useData();
  const { toast } = useToast();

  const [apiAssets, setApiAssets] = useState([]);
  const [apiRequests, setApiRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const loadData = useCallback(async () => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const [assetList, reqList] = await Promise.all([
        getEmployeeAssetsApi(),
        getRepairRequestsApi(),
      ]);
      setApiAssets(assetList);
      setApiRequests(reqList);
    } catch (err) {
      toast.error(err.message || 'Không thể tải danh sách bàn giao và yêu cầu.');
    } finally {
      setLoading(false);
    }
  }, [isApiSession, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadData]);

  const myAssets = useMemo(
    () => (isApiSession ? apiAssets : assets.filter((a) => a.assignedUserId === currentUser?.id)),
    [isApiSession, apiAssets, assets, currentUser]
  );

  const myRequests = useMemo(
    () => (isApiSession ? apiRequests : repairRequests.filter((r) => r.requesterId === currentUser?.id)),
    [isApiSession, apiRequests, repairRequests, currentUser]
  );

  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);
  const assetMap = useMemo(
    () => Object.fromEntries((isApiSession ? apiAssets : assets).map((a) => [a.id, a])),
    [isApiSession, apiAssets, assets]
  );

  const handleConfirmReceive = async (asset) => {
    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await confirmEmployeeHandoverApi(asset.id);
        toast.success(res.message || `Bạn đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
        await loadData();
      } catch (err) {
        toast.error(err.message || 'Không thể xác nhận bàn giao thiết bị.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    confirmAssetHandover(asset.id, currentUser);
    toast.success(`Bạn đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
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
        toast.success(res.message || `Đã gửi đề nghị trả thiết bị ${returnTarget.code}.`);
        setReturnTarget(null);
        setReturnReason('');
        await loadData();
      } catch (err) {
        toast.error(err.message || 'Không thể gửi đề nghị trả thiết bị.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    requestAssetReturn(returnTarget.id, returnReason.trim(), currentUser);
    toast.success(`Đã gửi xác nhận trả thiết bị ${returnTarget.code} đến Quản lý tài sản.`);
    setReturnTarget(null);
    setReturnReason('');
  };

  if (isApiSession && loading && apiAssets.length === 0 && apiRequests.length === 0) {
    return (
      <div className="space-y-8">
        <PageHeader title="Xác nhận bàn giao & yêu cầu" />
        <div className="bg-white rounded-sm border border-slate-200">
          <LoadingState message="Đang tải danh sách bàn giao và lịch sử yêu cầu..." />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Xác nhận bàn giao & yêu cầu"
        actions={
          isApiSession && (
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          )
        }
      />

      {/* Section 1: Handover Confirmations */}
      <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-blue-700" />
          <h3 className="text-sm font-semibold text-slate-900">Xác nhận bàn giao / Trả tài sản</h3>
        </div>

        {myAssets.length === 0 ? (
          <EmptyState
            title="Chưa có tài sản bàn giao"
            description="Hiện không có thiết bị nào được bàn giao cho tài khoản của bạn."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {myAssets.map((asset) => {
              const hdMeta = HANDOVER_STATUS_META[asset.handoverStatus] || HANDOVER_STATUS_META.CONFIRMED;
              return (
                <div
                  key={asset.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                >
                  <div className="flex items-start gap-3.5">
                    <img
                      src={asset.image}
                      alt={asset.name}
                      className="w-16 h-12 object-cover rounded-sm border border-slate-200 shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700">{asset.code}</span>
                        <span className="font-semibold text-sm text-slate-900">{asset.name}</span>
                        <Badge tone={hdMeta.tone} dot>
                          {hdMeta.label}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Serial: <span className="font-mono">{asset.serialNumber || '—'}</span> • Vị trí:{' '}
                        {asset.locationName || locMap[asset.locationId] || '—'} • Ngày giao:{' '}
                        {formatDateVN(asset.assignedDate)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {asset.handoverStatus === 'PENDING_CONFIRM' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleConfirmReceive(asset)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Xác nhận đã nhận tài sản
                      </button>
                    )}
                    {asset.handoverStatus === 'CONFIRMED' && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setReturnTarget(asset);
                          setReturnReason('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-amber-50 hover:border-amber-300 disabled:opacity-60 text-slate-700 hover:text-amber-800 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Xác nhận trả tài sản
                      </button>
                    )}
                    {asset.handoverStatus === 'PENDING_RETURN' && (
                      <span className="text-xs font-medium text-purple-700 bg-purple-50 px-3 py-1.5 rounded-sm border border-purple-200">
                        Đang chờ Quản lý thu hồi
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: All submitted requests */}
      <section className="bg-white rounded-sm border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-base font-bold text-slate-900">
            Lịch sử yêu cầu báo hỏng & bảo trì ({myRequests.length})
          </h3>
        </div>
        {myRequests.length === 0 ? (
          <EmptyState
            title="Chưa có yêu cầu nào"
            description="Bạn chưa gửi yêu cầu báo hỏng hoặc bảo trì thiết bị nào."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {myRequests.map((req) => {
              const asset = assetMap[req.assetId];
              const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.PENDING;
              const assetCode = req.assetCode || asset?.code || '—';
              const assetName = req.assetName || asset?.name || '';
              return (
                <div key={req.id} className="p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">{req.code}</span>
                      <span className="text-sm font-semibold text-slate-900">
                        {assetCode}
                        {assetName ? ` — ${assetName}` : ''}
                      </span>
                    </div>
                    <Badge tone={st.tone} dot>
                      {st.label}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>Nội dung:</strong> {req.issueType} — {req.description}
                  </div>
                  {(req.managerNote || req.resolution) && (
                    <div className="p-3 rounded-sm bg-blue-50/70 border border-blue-100 text-xs text-slate-700">
                      <strong className="text-blue-900">Phản hồi từ Quản lý:</strong>{' '}
                      {req.resolution || req.managerNote}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Return Modal */}
      <Modal
        isOpen={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Xác nhận trả tài sản ${returnTarget?.code || ''}`}
        subtitle={returnTarget?.name}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="return-handover-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-sm cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu trả thiết bị'}
            </button>
          </>
        }
      >
        <form id="return-handover-form" onSubmit={handleSubmitReturn} className="space-y-4">
          <FormField label="Lý do không còn sử dụng / bàn giao trả" required>
            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="VD: Kết thúc dự án lắp đặt, bàn giao lại cho bộ phận kho..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

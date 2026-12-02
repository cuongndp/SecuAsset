import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, RotateCcw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  formatDateVN,
  HANDOVER_STATUS_META,
  REQUEST_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeMyRequests() {
  const { currentUser } = useAuth();
  const {
    assets,
    locations,
    repairRequests,
    confirmAssetHandover,
    requestAssetReturn,
  } = useData();
  const { toast } = useToast();

  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState('');

  const myAssets = useMemo(
    () => assets.filter((a) => a.assignedUserId === currentUser?.id),
    [assets, currentUser]
  );

  const myRequests = useMemo(
    () => repairRequests.filter((r) => r.requesterId === currentUser?.id),
    [repairRequests, currentUser]
  );

  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);
  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);

  const handleConfirmReceive = (asset) => {
    confirmAssetHandover(asset.id, currentUser);
    toast.success(`Bạn đã xác nhận nhận bàn giao thiết bị ${asset.code}.`);
  };

  const handleSubmitReturn = (e) => {
    e.preventDefault();
    if (!returnReason.trim()) {
      toast.error('Vui lòng nhập lý do trả thiết bị.');
      return;
    }
    requestAssetReturn(returnTarget.id, returnReason.trim(), currentUser);
    toast.success(`Đã gửi xác nhận trả thiết bị ${returnTarget.code} đến Quản lý tài sản.`);
    setReturnTarget(null);
    setReturnReason('');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Xác nhận Bàn giao & Yêu cầu của tôi"
        description="Xác nhận đã nhận thiết bị được cấp phát, gửi yêu cầu trả tài sản khi không còn sử dụng và theo dõi toàn bộ phiếu đã gửi."
      />

      {/* Section 1: Handover Confirmations */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-blue-700" />
          <div>
            <h3 className="text-base font-bold text-slate-900">Xác nhận bàn giao / Trả tài sản</h3>
            <p className="text-xs text-slate-500">
              Kiểm tra kỹ mã tài sản, tình trạng thiết bị trước khi bấm xác nhận nhận hoặc đề nghị trả lại kho.
            </p>
          </div>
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
                      className="w-16 h-12 object-cover rounded-lg border border-slate-200 shrink-0"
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
                        Serial: <span className="font-mono">{asset.serialNumber}</span> • Vị trí:{' '}
                        {locMap[asset.locationId] || '—'} • Ngày giao: {formatDateVN(asset.assignedDate)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {asset.handoverStatus === 'PENDING_CONFIRM' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmReceive(asset)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Xác nhận đã nhận tài sản
                      </button>
                    )}
                    {asset.handoverStatus === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnTarget(asset);
                          setReturnReason('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-amber-50 hover:border-amber-300 text-slate-700 hover:text-amber-800 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Xác nhận trả tài sản
                      </button>
                    )}
                    {asset.handoverStatus === 'PENDING_RETURN' && (
                      <span className="text-xs font-medium text-purple-700 bg-purple-50 px-3 py-1.5 rounded-lg border border-purple-200">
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
      <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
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
              return (
                <div key={req.id} className="p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">{req.code}</span>
                      <span className="text-sm font-semibold text-slate-900">
                        {asset?.code} — {asset?.name}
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
                    <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-100 text-xs text-slate-700">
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="return-handover-form"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Gửi yêu cầu trả thiết bị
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

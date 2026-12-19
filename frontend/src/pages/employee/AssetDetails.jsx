import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  confirmEmployeeHandoverApi,
  getEmployeeAssetByIdApi,
} from '../../services/employeeService';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { QRCodeDisplay } from '../../components/common/QRCodeDisplay';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingState } from '../../components/common/LoadingState';
import {
  ASSET_STATUS_META,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function EmployeeAssetDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser, isApiSession } = useAuth();
  const { assets, categories, locations, confirmAssetHandover } = useData();
  const { toast } = useToast();

  const [apiAsset, setApiAsset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadApiAsset = useCallback(async () => {
    if (!isApiSession || !id) return;
    setLoading(true);
    try {
      const detail = await getEmployeeAssetByIdApi(id);
      setApiAsset(detail);
    } catch {
      setApiAsset(null);
    } finally {
      setLoading(false);
    }
  }, [isApiSession, id]);

  useEffect(() => {
    if (!isApiSession || !id) return undefined;
    const timer = setTimeout(() => {
      loadApiAsset();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, id, loadApiAsset]);

  const offlineAsset = useMemo(
    () => assets.find((a) => String(a.id) === String(id) && a.assignedUserId === currentUser?.id),
    [assets, id, currentUser]
  );

  const category = categories.find((c) => c.id === offlineAsset?.categoryId);
  const location = locations.find((l) => l.id === offlineAsset?.locationId);

  const asset = isApiSession
    ? apiAsset
    : offlineAsset
      ? {
          ...offlineAsset,
          categoryName: category?.name || '—',
          locationName: location?.name || '—',
        }
      : null;

  if (isApiSession && loading && !apiAsset) {
    return <LoadingState message="Đang tải thông tin thiết bị..." />;
  }

  if (!asset) {
    return (
      <div className="bg-white rounded-sm border border-slate-200 p-6">
        <EmptyState
          title="Không tìm thấy thiết bị"
          description="Thiết bị này không thuộc danh sách tài sản được cấp phát cho bạn."
          action={
            <button
              type="button"
              onClick={() => navigate('/employee/my-assets')}
              className="px-4 py-2 rounded-sm bg-blue-700 text-white text-sm font-medium cursor-pointer"
            >
              Quay lại Tài sản của tôi
            </button>
          }
        />
      </div>
    );
  }

  const handleConfirm = async () => {
    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await confirmEmployeeHandoverApi(asset.id);
        toast.success(res.message || `Đã xác nhận nhận tài sản ${asset.code}.`);
        await loadApiAsset();
      } catch (err) {
        toast.error(err?.message || 'Không thể xác nhận bàn giao.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    confirmAssetHandover(asset.id, currentUser);
    toast.success(`Đã xác nhận nhận tài sản ${asset.code}.`);
  };

  const stMeta = ASSET_STATUS_META[asset.status] || ASSET_STATUS_META.IN_USE;
  const hdMeta = asset.handoverStatus ? HANDOVER_STATUS_META[asset.handoverStatus] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${asset.code} — ${asset.name}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/employee/my-assets')}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm bg-white border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại
            </button>
            {asset.handoverStatus === 'PENDING_CONFIRM' && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Xác nhận đã nhận
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`/employee/report-damage?assetId=${asset.id}`)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Báo hỏng thiết bị này
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <div className="bg-white rounded-sm border border-slate-200 p-5 space-y-4">
            <img
              src={asset.image}
              alt={asset.name}
              className="w-full h-44 object-cover rounded-sm border border-slate-200"
            />
            <div className="flex flex-wrap gap-2">
              <Badge tone={stMeta.tone} dot>
                {stMeta.label}
              </Badge>
              {hdMeta && <Badge tone={hdMeta.tone}>{hdMeta.label}</Badge>}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{asset.description}</p>
          </div>

          <div className="bg-white rounded-sm border border-slate-200 p-5 flex flex-col items-center">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Mã QR thiết bị</h3>
            <QRCodeDisplay
              value={asset.qrValue || `SECUAM|${asset.code}|${asset.serialNumber}`}
              size={150}
              label={asset.code}
            />
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-sm border border-slate-200 p-5">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Thông số thiết bị được bàn giao
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <DetailCell label="Mã tài sản" value={asset.code} mono />
              <DetailCell label="Danh mục" value={asset.categoryName || '—'} />
              <DetailCell label="Thương hiệu / Model" value={`${asset.brand || '—'} ${asset.model || ''}`.trim()} />
              <DetailCell label="Serial Number" value={asset.serialNumber || '—'} mono />
              <DetailCell label="Vị trí lắp đặt" value={asset.locationName || '—'} />
              <DetailCell label="Ngày bàn giao" value={formatDateVN(asset.assignedDate)} />
              <DetailCell label="Hạn bảo hành" value={formatDateVN(asset.warrantyExpiry)} />
            </div>
          </div>

          <div className="bg-white rounded-sm border border-slate-200 p-5">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Lịch sử bàn giao & xử lý
            </h3>
            <div className="space-y-4">
              {(asset.history || []).map((item) => (
                <div key={item.id} className="flex items-start gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div className="flex-1 pb-3 border-b border-slate-100 last:border-none">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{item.note}</span>
                      <span className="text-[11px] font-mono text-slate-400">{formatDateVN(item.date)}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Thực hiện bởi: {item.actor}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailCell({ label, value, mono = false }) {
  return (
    <div className="p-3 rounded-sm bg-slate-50 border border-slate-100">
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-sm font-semibold text-slate-900 ${mono ? 'font-mono' : ''}`}>{value}</div>
    </div>
  );
}

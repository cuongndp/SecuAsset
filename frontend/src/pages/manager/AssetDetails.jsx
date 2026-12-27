import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Calendar, MapPin, Pencil, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { disposeAssetApi, getAssetByIdApi, regenerateAssetQrCodeApi, updateAssetApi } from '../../services/assetService';
import { getCategoriesApi } from '../../services/categoryService';
import { getLocationsApi } from '../../services/locationService';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { QRCodeDisplay } from '../../components/common/QRCodeDisplay';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingState } from '../../components/common/LoadingState';
import { AssetFormModal } from '../../components/forms/AssetFormModal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import {
  ASSET_STATUS_META,
  formatCurrencyVND,
  formatDateVN,
  HANDOVER_STATUS_META,
} from '../../utils/formatters';

export default function ManagerAssetDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser, isApiSession } = useAuth();
  const { assets, categories, locations, departments, users, updateAsset } = useData();
  const { toast } = useToast();

  const [apiAsset, setApiAsset] = useState(null);
  const [apiCategories, setApiCategories] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [loading, setLoading] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [disposeConfirm, setDisposeConfirm] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenReason, setRegenReason] = useState('');
  const [regenLoading, setRegenLoading] = useState(false);

  const loadAssetDetail = useCallback(async () => {
    if (!isApiSession || !id) return;
    setLoading(true);
    try {
      const detail = await getAssetByIdApi(id);
      setApiAsset(detail);
    } catch {
      setApiAsset(null);
    } finally {
      setLoading(false);
    }
  }, [isApiSession, id]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadAssetDetail();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadAssetDetail]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    Promise.all([getCategoriesApi({ status: 'ACTIVE' }), getLocationsApi({ status: 'ACTIVE' })])
      .then(([cats, locs]) => {
        if (!active) return;
        setApiCategories(cats);
        setApiLocations(locs);
      })
      .catch(() => {
        // Bỏ qua nếu không tải được danh mục/vị trí
      });
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const offlineAsset = useMemo(
    () => assets.find((a) => String(a.id) === String(id)),
    [assets, id]
  );
  const asset = isApiSession ? apiAsset : offlineAsset;

  const categoriesList = isApiSession ? apiCategories : categories;
  const locationsList = isApiSession ? apiLocations : locations;

  const category = categoriesList.find((c) => String(c.id) === String(asset?.categoryId));
  const location = locationsList.find((l) => String(l.id) === String(asset?.locationId));
  const department = departments.find((d) => String(d.id) === String(asset?.departmentId));
  const assignee = users.find((u) => String(u.id) === String(asset?.assignedUserId));

  if (isApiSession && loading && !apiAsset) {
    return <LoadingState message="Đang tải thông tin chi tiết tài sản..." />;
  }

  if (!asset) {
    return (
      <div className="bg-white rounded-sm border border-slate-200 p-6">
        <EmptyState
          title="Không tìm thấy tài sản"
          description="Tài sản này không tồn tại hoặc đã bị xóa khỏi hệ thống."
          action={
            <button
              type="button"
              onClick={() => navigate('/manager/assets')}
              className="px-4 py-2 rounded-sm bg-blue-700 text-white text-sm font-medium cursor-pointer"
            >
              Quay lại danh sách
            </button>
          }
        />
      </div>
    );
  }

  const statusMeta = ASSET_STATUS_META[asset.status] || ASSET_STATUS_META.IN_STOCK;
  const handoverMeta = asset.handoverStatus ? HANDOVER_STATUS_META[asset.handoverStatus] : null;
  const categoryLabel = asset.categoryName || category?.name || '—';
  const locationLabel = asset.locationName || location?.name || '—';
  const departmentLabel = asset.departmentName || department?.name || '—';
  const assigneeName = asset.assignedUserName || assignee?.fullName || '';
  const qrValue = asset.qrValue || `SECUAM|${asset.code}|${asset.serialNumber || asset.code}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${asset.code} — ${asset.name}`}
        description="Hồ sơ kỹ thuật chi tiết, mã QR định danh và lịch sử vòng đời thiết bị."
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={loadAssetDetail}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/manager/assets')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              Chỉnh sửa
            </button>
            {asset.status !== 'DISPOSED' && (
              <button
                type="button"
                onClick={() => setDisposeConfirm(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-sm font-medium cursor-pointer"
              >
                <Ban className="w-4 h-4" />
                Ngừng sử dụng
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Image & QR */}
        <div className="space-y-6">
          <div className="bg-white rounded-sm border border-slate-200 p-5 space-y-4">
            <img
              src={asset.image}
              alt={asset.name}
              className="w-full h-48 object-cover rounded-sm border border-slate-200 bg-slate-100"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta.tone} dot>
                {statusMeta.label}
              </Badge>
              {handoverMeta && <Badge tone={handoverMeta.tone}>{handoverMeta.label}</Badge>}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{asset.description || 'Chưa có mô tả chi tiết.'}</p>
          </div>

          <div className="bg-white rounded-sm border border-slate-200 p-5 flex flex-col items-center text-center">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Mã QR Định danh Thiết bị</h3>
            <QRCodeDisplay
              value={qrValue}
              size={156}
              label={asset.code}
            />
            <p className="text-[11px] text-slate-500 mt-3">
              Quét mã QR để tra cứu nhanh số serial, vị trí đặt và lịch sử bảo trì.
            </p>
            {asset.status !== 'DISPOSED' && (
              <div className="w-full mt-3 pt-3 border-t border-slate-100 no-print">
                {regenOpen ? (
                  <div className="text-left space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Lý do cấp lại mã QR *
                    </label>
                    <input
                      type="text"
                      value={regenReason}
                      onChange={(e) => setRegenReason(e.target.value)}
                      placeholder="VD: Tem mờ, rách hoặc thay mới..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-sm outline-none focus:border-blue-600"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={regenLoading}
                        onClick={() => {
                          setRegenOpen(false);
                          setRegenReason('');
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-sm cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        disabled={regenLoading}
                        onClick={async () => {
                          if (!regenReason.trim()) {
                            toast.error('Vui lòng nhập lý do cấp lại mã QR.');
                            return;
                          }
                          if (!isApiSession) {
                            const nextVal = `SECUAM|${asset.code}|${asset.serialNumber || asset.code}|V${Date.now().toString().slice(-4)}`;
                            updateAsset(asset.id, { qrValue: nextVal });
                            setRegenOpen(false);
                            setRegenReason('');
                            toast.success('Đã cấp lại mã QR mới.');
                            return;
                          }
                          setRegenLoading(true);
                          try {
                            const updatedQr = await regenerateAssetQrCodeApi(asset.id, regenReason.trim());
                            setApiAsset((prev) => (prev ? { ...prev, qrValue: updatedQr.qrValue } : prev));
                            setRegenOpen(false);
                            setRegenReason('');
                            toast.success('Đã thu hồi tem cũ và cấp lại mã QR mới.');
                          } catch (err) {
                            toast.error(err?.message || 'Không thể cấp lại mã QR.');
                          } finally {
                            setRegenLoading(false);
                          }
                        }}
                        className="px-3 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
                      >
                        {regenLoading ? 'Đang xử lý...' : 'Xác nhận'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer"
                    >
                      In tem QR
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegenOpen(true)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-sm cursor-pointer"
                    >
                      Cấp lại mã QR
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Technical specs & History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-sm border border-slate-200 p-5">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Thông tin kỹ thuật & Quản lý
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <InfoRow label="Mã tài sản" value={asset.code} mono />
              <InfoRow label="Danh mục" value={categoryLabel} />
              <InfoRow label="Thương hiệu" value={asset.brand || '—'} />
              <InfoRow label="Model" value={asset.model || '—'} />
              <InfoRow label="Serial Number" value={asset.serialNumber || '—'} mono />
              <InfoRow label="Giá trị tài sản" value={formatCurrencyVND(asset.value)} strong />
              <InfoRow label="Ngày mua / tiếp nhận" value={formatDateVN(asset.purchaseDate)} icon={Calendar} />
              <InfoRow label="Thời hạn bảo hành" value={formatDateVN(asset.warrantyExpiry)} icon={ShieldCheck} />
              <InfoRow label="Vị trí hiện tại" value={locationLabel} icon={MapPin} />
              <InfoRow
                label="Người đang sử dụng"
                value={assigneeName ? `${assigneeName} (${departmentLabel})` : 'Chưa bàn giao (Trong kho)'}
                icon={User}
              />
            </div>
          </div>

          <div className="bg-white rounded-sm border border-slate-200 p-5">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Lịch sử vòng đời tài sản
            </h3>
            <div className="space-y-4">
              {(asset.history || []).length === 0 ? (
                <div className="text-sm text-slate-500">Chưa có bản ghi lịch sử nào.</div>
              ) : (
                (asset.history || []).map((item) => (
                  <div key={item.id} className="flex items-start gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                    <div className="flex-1 pb-3 border-b border-slate-100 last:border-none">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800">{item.note}</span>
                        <span className="text-[11px] font-mono text-slate-400">{formatDateVN(item.date)}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">Thực hiện bởi: {item.actor}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {editOpen && (
        <AssetFormModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          initialAsset={asset}
          categories={categoriesList}
          locations={locationsList}
          onSubmit={async (payload) => {
            if (isApiSession) {
              const updated = await updateAssetApi(asset.id, payload);
              setApiAsset(updated);
              toast.success(`Đã cập nhật tài sản ${payload.code}.`);
              return;
            }
            updateAsset(asset.id, payload, currentUser);
            toast.success(`Đã cập nhật tài sản ${payload.code}.`);
          }}
        />
      )}

      <ConfirmDialog
        isOpen={disposeConfirm}
        onClose={() => setDisposeConfirm(false)}
        onConfirm={async () => {
          if (isApiSession) {
            try {
              const updated = await disposeAssetApi(asset.id);
              setApiAsset(updated);
              toast.warning(`Đã chuyển trạng thái ${asset.code} sang Đã thanh lý / Ngừng sử dụng.`);
            } catch (err) {
              toast.error(err?.message || 'Không thể thanh lý tài sản.');
            }
            return;
          }
          updateAsset(
            asset.id,
            { status: 'DISPOSED', assignedUserId: null, departmentId: null, handoverStatus: null },
            currentUser
          );
          toast.warning(`Đã chuyển trạng thái ${asset.code} sang Đã thanh lý / Ngừng sử dụng.`);
        }}
        title="Ngừng sử dụng / Thanh lý tài sản"
        message={`Xác nhận chuyển thiết bị "${asset.name}" (${asset.code}) sang trạng thái Ngừng sử dụng / Thanh lý?`}
        confirmText="Xác nhận ngừng sử dụng"
      />
    </div>
  );
}

function InfoRow({ label, value, mono = false, strong = false, icon: Icon }) {
  return (
    <div className="p-3 rounded-sm bg-slate-50 border border-slate-100">
      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
        {Icon && <Icon className="w-3.5 h-3.5 text-slate-400" />}
        {label}
      </div>
      <div
        className={`mt-1 text-sm ${mono ? 'font-mono' : ''} ${
          strong ? 'font-bold text-blue-800' : 'font-semibold text-slate-900'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

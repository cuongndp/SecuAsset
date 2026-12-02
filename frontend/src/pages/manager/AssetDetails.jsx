import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Calendar, MapPin, Pencil, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { QRCodeDisplay } from '../../components/common/QRCodeDisplay';
import { EmptyState } from '../../components/common/EmptyState';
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
  const { currentUser } = useAuth();
  const { assets, categories, locations, departments, users, updateAsset } = useData();
  const { toast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [disposeConfirm, setDisposeConfirm] = useState(false);

  const asset = useMemo(() => assets.find((a) => a.id === id), [assets, id]);
  const category = categories.find((c) => c.id === asset?.categoryId);
  const location = locations.find((l) => l.id === asset?.locationId);
  const department = departments.find((d) => d.id === asset?.departmentId);
  const assignee = users.find((u) => u.id === asset?.assignedUserId);

  if (!asset) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <EmptyState
          title="Không tìm thấy tài sản"
          description="Tài sản này không tồn tại hoặc đã bị xóa khỏi hệ thống."
          action={
            <button
              type="button"
              onClick={() => navigate('/manager/assets')}
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium cursor-pointer"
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${asset.code} — ${asset.name}`}
        description="Hồ sơ kỹ thuật chi tiết, mã QR định danh và lịch sử vòng đời thiết bị."
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/manager/assets')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại
            </button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              Chỉnh sửa
            </button>
            {asset.status !== 'DISPOSED' && (
              <button
                type="button"
                onClick={() => setDisposeConfirm(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-sm font-medium cursor-pointer"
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
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <img
              src={asset.image}
              alt={asset.name}
              className="w-full h-48 object-cover rounded-xl border border-slate-200 bg-slate-100"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusMeta.tone} dot>
                {statusMeta.label}
              </Badge>
              {handoverMeta && <Badge tone={handoverMeta.tone}>{handoverMeta.label}</Badge>}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{asset.description || 'Chưa có mô tả chi tiết.'}</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col items-center text-center">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Mã QR Định danh Thiết bị</h3>
            <QRCodeDisplay
              value={`SECUAM|${asset.code}|${asset.serialNumber}`}
              size={156}
              label={asset.code}
            />
            <p className="text-[11px] text-slate-500 mt-3">
              Quét mã QR để tra cứu nhanh số serial, vị trí đặt và lịch sử bảo trì.
            </p>
          </div>
        </div>

        {/* Right: Technical specs & History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Thông tin kỹ thuật & Quản lý
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <InfoRow label="Mã tài sản" value={asset.code} mono />
              <InfoRow label="Danh mục" value={category?.name || '—'} />
              <InfoRow label="Thương hiệu" value={asset.brand} />
              <InfoRow label="Model" value={asset.model || '—'} />
              <InfoRow label="Serial Number" value={asset.serialNumber} mono />
              <InfoRow label="Giá trị tài sản" value={formatCurrencyVND(asset.value)} strong />
              <InfoRow label="Ngày mua / tiếp nhận" value={formatDateVN(asset.purchaseDate)} icon={Calendar} />
              <InfoRow label="Thời hạn bảo hành" value={formatDateVN(asset.warrantyExpiry)} icon={ShieldCheck} />
              <InfoRow label="Vị trí hiện tại" value={location?.name || '—'} icon={MapPin} />
              <InfoRow
                label="Người đang sử dụng"
                value={assignee ? `${assignee.fullName} (${department?.name || '—'})` : 'Chưa bàn giao (Trong kho)'}
                icon={User}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Lịch sử vòng đời tài sản
            </h3>
            <div className="space-y-4">
              {(asset.history || []).map((item) => (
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
              ))}
            </div>
          </div>
        </div>
      </div>

      {editOpen && (
        <AssetFormModal
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          initialAsset={asset}
          categories={categories}
          locations={locations}
          onSubmit={(payload) => {
            updateAsset(asset.id, payload, currentUser);
            toast.success(`Đã cập nhật tài sản ${payload.code}.`);
          }}
        />
      )}

      <ConfirmDialog
        isOpen={disposeConfirm}
        onClose={() => setDisposeConfirm(false)}
        onConfirm={() => {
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
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
      <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide flex items-center gap-1">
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

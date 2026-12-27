import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, PackagePlus, Pencil, Plus, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import {
  createAssetApi,
  deleteAssetApi,
  getAssetQrCodeApi,
  getAssetsApi,
  regenerateAssetQrCodeApi,
  updateAssetApi,
} from '../../services/assetService';
import { getCategoriesApi } from '../../services/categoryService';
import { getLocationsApi } from '../../services/locationService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { QRCodeDisplay } from '../../components/common/QRCodeDisplay';
import { QrScannerModal } from '../../components/common/QrScannerModal';
import { AssetFormModal } from '../../components/forms/AssetFormModal';
import { ASSET_STATUS_META, formatCurrencyVND, formatDateVN } from '../../utils/formatters';

export default function ManagerAssets() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, categories, locations, users, createAsset, updateAsset, deleteAsset } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [apiAssets, setApiAssets] = useState([]);
  const [apiCategories, setApiCategories] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [formModeTitle, setFormModeTitle] = useState('');
  const [editingAsset, setEditingAsset] = useState(null);
  const [qrAsset, setQrAsset] = useState(null);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenReason, setRegenReason] = useState('');
  const [regenLoading, setRegenLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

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
        // Bỏ qua nếu không tải được danh mục/vị trí lọc
      });
    return () => {
      active = false;
    };
  }, [isApiSession]);

  const loadApiAssets = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getAssetsApi({
        search,
        categoryId: categoryFilter,
        locationId: locationFilter,
        status: statusFilter,
      });
      setApiAssets(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách tài sản.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, categoryFilter, locationFilter, statusFilter, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiAssets();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiAssets]);

  const categoriesList = isApiSession ? apiCategories : categories;
  const locationsList = isApiSession ? apiLocations : locations;

  const categoryMap = useMemo(
    () => Object.fromEntries(categoriesList.map((c) => [String(c.id), c.name])),
    [categoriesList]
  );
  const locationMap = useMemo(
    () => Object.fromEntries(locationsList.map((l) => [String(l.id), l.name])),
    [locationsList]
  );
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [String(u.id), u.fullName])), [users]);

  const filteredAssets = useMemo(() => {
    if (isApiSession) return apiAssets;
    const kw = search.trim().toLowerCase();
    return assets.filter((a) => {
      const matchSearch =
        !kw ||
        a.code.toLowerCase().includes(kw) ||
        a.name.toLowerCase().includes(kw) ||
        a.serialNumber.toLowerCase().includes(kw) ||
        a.brand.toLowerCase().includes(kw);
      const matchCat = categoryFilter === 'ALL' || String(a.categoryId) === String(categoryFilter);
      const matchLoc = locationFilter === 'ALL' || String(a.locationId) === String(locationFilter);
      const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
      return matchSearch && matchCat && matchLoc && matchStatus;
    });
  }, [isApiSession, apiAssets, assets, search, categoryFilter, locationFilter, statusFilter]);

  const openCreate = (isReceive = false) => {
    setEditingAsset(null);
    setFormModeTitle(isReceive ? 'Tiếp nhận tài sản mới vào kho' : 'Thêm tài sản mới');
    setFormOpen(true);
  };

  const openEdit = (asset) => {
    setEditingAsset(asset);
    setFormModeTitle('');
    setFormOpen(true);
  };

  const openQrPreview = async (asset) => {
    setQrAsset(asset);
    if (!isApiSession) return;
    try {
      const qr = await getAssetQrCodeApi(asset.id);
      setQrAsset((prev) => (prev && prev.id === asset.id ? { ...prev, qrValue: qr.qrValue } : prev));
    } catch {
      // Giữ giá trị QR suy diễn từ asset nếu không tải riêng được
    }
  };

  const handleSaveAsset = async (payload) => {
    if (isApiSession) {
      if (editingAsset) {
        await updateAssetApi(editingAsset.id, payload);
        toast.success(`Đã cập nhật thông tin tài sản ${payload.code}.`);
      } else {
        await createAssetApi(payload);
        toast.success(`Đã tiếp nhận tài sản ${payload.code} vào hệ thống.`);
      }
      await loadApiAssets();
      return;
    }

    if (editingAsset) {
      updateAsset(editingAsset.id, payload, currentUser);
      toast.success(`Đã cập nhật thông tin tài sản ${payload.code}.`);
    } else {
      createAsset(payload, currentUser);
      toast.success(`Đã tiếp nhận tài sản ${payload.code} vào hệ thống.`);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleteTarget) return;
    if (isApiSession) {
      try {
        await deleteAssetApi(deleteTarget.id);
        toast.success(`Đã xóa tài sản ${deleteTarget.code}.`);
        await loadApiAssets();
      } catch (err) {
        toast.error(err?.message || 'Không thể xóa tài sản.');
      }
      return;
    }
    deleteAsset(deleteTarget.id, currentUser);
    toast.success(`Đã xóa tài sản ${deleteTarget.code}.`);
  };

  const columns = [
    {
      key: 'code',
      label: 'Thiết bị & Mã tài sản',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3 min-w-[230px]">
          <img
            src={row.image}
            alt={row.name}
            className="w-14 h-10 object-cover rounded-sm border border-slate-200 shrink-0 bg-slate-100"
          />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/manager/assets/${row.id}`)}
              className="font-semibold text-slate-900 hover:text-blue-700 text-left line-clamp-1 cursor-pointer"
            >
              {row.name}
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span className="font-mono font-semibold text-blue-700">{row.code}</span>
              <span>•</span>
              <span>{row.brand || '—'}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'categoryId',
      label: 'Danh mục',
      sortable: true,
      sortValue: (r) => r.categoryName || categoryMap[String(r.categoryId)] || '',
      render: (r) => (
        <span className="text-xs font-medium text-slate-700">
          {r.categoryName || categoryMap[String(r.categoryId)] || '—'}
        </span>
      ),
    },
    {
      key: 'locationId',
      label: 'Vị trí & Người giữ',
      render: (r) => (
        <div>
          <div className="text-xs font-medium text-slate-800">
            {r.locationName || locationMap[String(r.locationId)] || '—'}
          </div>
          <div className="text-[11px] text-slate-500">
            {r.assignedUserName || r.assignedUserId
              ? `Đang giữ: ${r.assignedUserName || userMap[String(r.assignedUserId)] || r.assignedUserId}`
              : 'Chưa bàn giao'}
          </div>
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Giá trị',
      sortable: true,
      align: 'right',
      render: (r) => (
        <div className="text-right">
          <div className="text-xs font-bold text-slate-900">{formatCurrencyVND(r.value)}</div>
          <div className="text-[11px] text-slate-400">BH: {formatDateVN(r.warrantyExpiry)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Tình trạng',
      sortable: true,
      render: (r) => {
        const meta = ASSET_STATUS_META[r.status] || ASSET_STATUS_META.IN_STOCK;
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
          <button
            type="button"
            onClick={() => openQrPreview(r)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            title="Xem mã QR"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/manager/assets/${r.id}`)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Chỉnh sửa"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-sm text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            title="Xóa tài sản"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý Tài sản & Thiết bị An ninh"
        description="Quản lý toàn bộ hồ sơ thiết bị, tiếp nhận tài sản mới, tra cứu mã QR và theo dõi tình trạng sử dụng."
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={loadApiAssets}
                disabled={loadingList}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={() => setQrScanOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-blue-700" />
              Quét mã QR
            </button>
            <button
              type="button"
              onClick={() => openCreate(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium cursor-pointer"
            >
              <PackagePlus className="w-4 h-4 text-blue-700" />
              Tiếp nhận tài sản
            </button>
            <button
              type="button"
              onClick={() => openCreate(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm tài sản
            </button>
          </>
        }
      />

      <DataTable
        columns={columns}
        data={filteredAssets}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã, tên tài sản, serial, hãng..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
            >
              <option value="ALL">Tất cả danh mục</option>
              {categoriesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
            >
              <option value="ALL">Tất cả vị trí</option>
              {locationsList.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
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
          </div>
        }
      />

      {formOpen && (
        <AssetFormModal
          isOpen={formOpen}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSaveAsset}
          initialAsset={editingAsset}
          categories={categoriesList}
          locations={locationsList}
          existingCodes={(isApiSession ? apiAssets : assets).map((a) => a.code)}
          modeTitle={formModeTitle}
        />
      )}

      {/* QR Code Preview Modal */}
      <Modal
        isOpen={Boolean(qrAsset)}
        onClose={() => {
          setQrAsset(null);
          setRegenOpen(false);
          setRegenReason('');
        }}
        title={`Mã QR Định danh: ${qrAsset?.code || ''}`}
        subtitle={qrAsset?.name}
        size="sm"
      >
        {qrAsset && (
          <div className="flex flex-col items-center text-center space-y-4">
            <QRCodeDisplay
              value={qrAsset.qrValue || `SECUAM|${qrAsset.code}|${qrAsset.serialNumber || qrAsset.code}`}
              size={180}
              label={qrAsset.code}
            />
            <div className="text-xs text-slate-600 space-y-1">
              <div>
                <strong>Serial:</strong> {qrAsset.serialNumber || '—'}
              </div>
              <div>
                <strong>Vị trí:</strong> {qrAsset.locationName || locationMap[String(qrAsset.locationId)] || '—'}
              </div>
            </div>

            {regenOpen ? (
              <div className="w-full p-3 rounded-sm border border-slate-200 bg-slate-50 text-left space-y-2 no-print">
                <label className="block text-xs font-semibold text-slate-700">
                  Lý do thu hồi tem cũ & cấp lại mã QR *
                </label>
                <input
                  type="text"
                  value={regenReason}
                  onChange={(e) => setRegenReason(e.target.value)}
                  placeholder="VD: Tem bị mờ, rách hoặc dán nhầm..."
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
                        const nextVal = `SECUAM|${qrAsset.code}|${qrAsset.serialNumber || qrAsset.code}|V${Date.now().toString().slice(-4)}`;
                        updateAsset(qrAsset.id, { qrValue: nextVal });
                        setQrAsset((prev) => (prev ? { ...prev, qrValue: nextVal } : prev));
                        setRegenOpen(false);
                        setRegenReason('');
                        toast.success(`Đã cấp lại mã QR mới cho ${qrAsset.code}.`);
                        return;
                      }
                      setRegenLoading(true);
                      try {
                        const updatedQr = await regenerateAssetQrCodeApi(qrAsset.id, regenReason.trim());
                        setQrAsset((prev) => (prev ? { ...prev, qrValue: updatedQr.qrValue } : prev));
                        setApiAssets((prev) =>
                          prev.map((a) => (a.id === qrAsset.id ? { ...a, qrValue: updatedQr.qrValue } : a))
                        );
                        setRegenOpen(false);
                        setRegenReason('');
                        toast.success(`Đã thu hồi tem cũ và cấp lại mã QR mới cho ${qrAsset.code}.`);
                      } catch (err) {
                        toast.error(err?.message || 'Không thể cấp lại mã QR.');
                      } finally {
                        setRegenLoading(false);
                      }
                    }}
                    className="px-3 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
                  >
                    {regenLoading ? 'Đang cấp lại...' : 'Xác nhận cấp lại'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer"
                >
                  In tem QR thiết bị
                </button>
                {qrAsset.status !== 'DISPOSED' && (
                  <button
                    type="button"
                    onClick={() => setRegenOpen(true)}
                    className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-sm cursor-pointer"
                  >
                    Cấp lại mã QR
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      <QrScannerModal isOpen={qrScanOpen} onClose={() => setQrScanOpen(false)} />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAsset}
        title="Xác nhận xóa tài sản"
        message={`Bạn có chắc muốn xóa tài sản "${deleteTarget?.name}" (${deleteTarget?.code})?`}
      />
    </div>
  );
}

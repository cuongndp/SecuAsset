import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getAssetsApi } from '../../services/assetService';
import { getDepartmentsApi } from '../../services/departmentService';
import { getLocationsApi } from '../../services/locationService';
import { createTransferApi, getTransfersApi } from '../../services/transferService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import { formatDateVN } from '../../utils/formatters';

export default function ManagerAssetTransfers() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, locations, departments, transfers, transferAsset } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [apiAssets, setApiAssets] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [apiDepartments, setApiDepartments] = useState([]);
  const [apiTransfers, setApiTransfers] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadFormOptions = useCallback(async () => {
    if (!isApiSession) return;
    try {
      const [allAssets, locs, depts] = await Promise.all([
        getAssetsApi(),
        getLocationsApi({ status: 'ACTIVE' }),
        getDepartmentsApi({ status: 'ACTIVE' }),
      ]);
      setApiAssets(allAssets);
      setApiLocations(locs);
      setApiDepartments(depts);
    } catch {
      // Bỏ qua nếu không tải được danh mục phụ trợ
    }
  }, [isApiSession]);

  const loadApiTransfers = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getTransfersApi(search);
      setApiTransfers(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải lịch sử điều chuyển.');
    } finally {
      setLoadingList(false);
    }
  }, [isApiSession, search, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadFormOptions();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadFormOptions]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiTransfers();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiTransfers]);

  const assetsList = isApiSession ? apiAssets : assets;
  const locationsList = isApiSession ? apiLocations : locations;
  const departmentsList = isApiSession ? apiDepartments : departments;

  const transferableAssets = useMemo(
    () => assetsList.filter((a) => a.status !== 'DISPOSED'),
    [assetsList]
  );

  const [form, setForm] = useState({
    assetId: '',
    toLocationId: '',
    toDepartmentId: '',
    reason: '',
  });

  const assetMap = useMemo(() => Object.fromEntries(assetsList.map((a) => [String(a.id), a])), [assetsList]);
  const locMap = useMemo(() => Object.fromEntries(locationsList.map((l) => [String(l.id), l.name])), [locationsList]);
  const deptMap = useMemo(() => Object.fromEntries(departmentsList.map((d) => [String(d.id), d.name])), [departmentsList]);

  const filteredTransfers = useMemo(() => {
    if (isApiSession) return apiTransfers;
    const kw = search.trim().toLowerCase();
    return transfers.filter((trf) => {
      const asset = assetMap[String(trf.assetId)];
      return (
        !kw ||
        trf.code.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw) ||
        trf.reason.toLowerCase().includes(kw)
      );
    });
  }, [isApiSession, apiTransfers, transfers, search, assetMap]);

  const openModal = () => {
    setForm({
      assetId: '',
      toLocationId: '',
      toDepartmentId: '',
      reason: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.assetId || !form.toLocationId || !form.reason.trim()) {
      toast.error('Vui lòng chọn thiết bị, vị trí mới và nhập lý do điều chuyển.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        await createTransferApi(form);
        toast.success('Đã ghi nhận điều chuyển tài sản và cập nhật vị trí mới.');
        setModalOpen(false);
        await Promise.all([loadApiTransfers(), loadFormOptions()]);
      } catch (err) {
        toast.error(err?.message || 'Không thể lập lệnh điều chuyển tài sản.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    transferAsset(form, currentUser);
    toast.success('Đã ghi nhận điều chuyển tài sản và cập nhật vị trí mới.');
    setModalOpen(false);
  };

  const selectedAsset = assetMap[String(form.assetId)];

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
        const asset = assetMap[String(r.assetId)];
        return (
          <div>
            <div className="font-semibold text-slate-900">{r.assetName || asset?.name || r.assetId}</div>
            <div className="text-xs font-mono text-slate-500">{r.assetCode || asset?.code}</div>
          </div>
        );
      },
    },
    {
      key: 'fromLocationId',
      label: 'Từ vị trí / phòng ban',
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-700">
            {r.fromLocationName || locMap[String(r.fromLocationId)] || '—'}
          </div>
          <div className="text-slate-400">
            {r.fromDepartmentName || deptMap[String(r.fromDepartmentId)] || 'Kho trung tâm'}
          </div>
        </div>
      ),
    },
    {
      key: 'toLocationId',
      label: 'Đến vị trí / phòng ban',
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-blue-700">
            {r.toLocationName || locMap[String(r.toLocationId)] || '—'}
          </div>
          <div className="text-slate-500">
            {r.toDepartmentName || deptMap[String(r.toDepartmentId)] || 'Kho trung tâm'}
          </div>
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
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={() => {
                  loadApiTransfers();
                  loadFormOptions();
                }}
                disabled={loadingList}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={openModal}
              disabled={transferableAssets.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo lệnh điều chuyển
            </button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={filteredTransfers}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo số phiếu, mã thiết bị, lý do..."
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Điều chuyển vị trí / phòng ban tài sản"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="transfer-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />}
              Xác nhận điều chuyển
            </button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Chọn thiết bị cần điều chuyển" required>
            <SearchableSelect
              value={form.assetId}
              onChange={(val) => setForm({ ...form, assetId: val })}
              placeholder="Nhập mã hoặc tên thiết bị để tìm..."
              emptyMessage="Không có thiết bị khả dụng để điều chuyển"
              options={transferableAssets.map((a) => ({
                value: a.id,
                label: `${a.code} — ${a.name}`,
                sublabel: [a.brand, a.model, a.serialNumber].filter(Boolean).join(' • '),
                keywords: `${a.code} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''}`,
              }))}
            />
          </FormField>

          {selectedAsset && (
            <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <strong>Vị trí hiện tại:</strong>{' '}
              {selectedAsset.locationName || locMap[String(selectedAsset.locationId)] || '—'} •{' '}
              <strong>Phòng ban:</strong>{' '}
              {selectedAsset.departmentName || deptMap[String(selectedAsset.departmentId)] || 'Kho trung tâm'}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Vị trí mới" required>
              <SearchableSelect
                value={form.toLocationId}
                onChange={(val) => setForm({ ...form, toLocationId: val })}
                placeholder="Chọn hoặc nhập mã / tên vị trí mới..."
                emptyMessage="Chưa có dữ liệu vị trí"
                options={locationsList.map((l) => ({
                  value: l.id,
                  label: l.code ? `${l.code} — ${l.name}` : l.name,
                  sublabel: l.areaType || '',
                  keywords: `${l.code || ''} ${l.name || ''} ${l.areaType || ''}`,
                }))}
              />
            </FormField>

            <FormField label="Phòng ban tiếp nhận">
              <SearchableSelect
                value={form.toDepartmentId}
                onChange={(val) => setForm({ ...form, toDepartmentId: val })}
                placeholder="Để trống nếu chuyển về Kho trung tâm..."
                emptyMessage="Chưa có dữ liệu phòng ban"
                options={departmentsList.map((d) => ({
                  value: d.id,
                  label: d.code ? `${d.code} — ${d.name}` : d.name,
                  keywords: `${d.code || ''} ${d.name || ''}`,
                }))}
              />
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

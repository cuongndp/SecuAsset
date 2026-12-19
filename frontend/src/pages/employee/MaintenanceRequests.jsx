import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Loader2, Plus, RefreshCw, Wrench } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getEmployeeAssetsApi } from '../../services/employeeService';
import {
  createRepairRequestApi,
  getRepairRequestsApi,
} from '../../services/repairRequestService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingState } from '../../components/common/LoadingState';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import { PRIORITY_META, REQUEST_STATUS_META } from '../../utils/formatters';

export default function EmployeeMaintenanceRequests() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, repairRequests, createRepairRequest } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [apiAssets, setApiAssets] = useState([]);
  const [apiRequests, setApiRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailReq, setDetailReq] = useState(null);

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
      toast.error(err.message || 'Không thể tải danh sách yêu cầu bảo trì.');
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

  const [form, setForm] = useState({
    assetId: '',
    requestType: 'MAINTENANCE',
    issueType: 'Bảo dưỡng định kỳ / Vệ sinh thiết bị',
    priority: 'MEDIUM',
    description: '',
  });

  const assetMap = useMemo(
    () => Object.fromEntries((isApiSession ? apiAssets : assets).map((a) => [a.id, a])),
    [isApiSession, apiAssets, assets]
  );

  const myRequests = useMemo(() => {
    const source = isApiSession
      ? apiRequests
      : repairRequests.filter((r) => r.requesterId === currentUser?.id);
    const kw = search.trim().toLowerCase();
    return source.filter((r) => {
      const asset = assetMap[r.assetId];
      const assetCode = r.assetCode || asset?.code || '';
      const assetName = r.assetName || asset?.name || '';
      const matchSearch =
        !kw ||
        (r.code || '').toLowerCase().includes(kw) ||
        (r.issueType || '').toLowerCase().includes(kw) ||
        assetCode.toLowerCase().includes(kw) ||
        assetName.toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [isApiSession, apiRequests, repairRequests, currentUser, search, statusFilter, assetMap]);

  const openCreateModal = () => {
    setForm({
      assetId: '',
      requestType: 'MAINTENANCE',
      issueType: 'Bảo dưỡng định kỳ / Vệ sinh thiết bị',
      priority: 'MEDIUM',
      description: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.assetId || !form.description.trim()) {
      toast.error('Vui lòng chọn thiết bị và nhập nội dung yêu cầu.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        await createRepairRequestApi({
          assetId: Number(form.assetId),
          requestType: form.requestType,
          issueType: form.issueType,
          priority: form.priority,
          description: form.description.trim(),
        });
        toast.success('Đã gửi yêu cầu bảo trì/sửa chữa đến Quản lý tài sản.');
        setModalOpen(false);
        await loadData();
      } catch (err) {
        toast.error(err.message || 'Không thể gửi yêu cầu bảo trì.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    createRepairRequest(form, currentUser);
    toast.success('Đã gửi yêu cầu bảo trì/sửa chữa đến Quản lý tài sản.');
    setModalOpen(false);
  };

  const columns = [
    {
      key: 'code',
      label: 'Mã yêu cầu',
      sortable: true,
      render: (r) => (
        <div>
          <span className="font-mono text-xs font-bold text-blue-700">{r.code}</span>
          <div className="text-[11px] text-slate-400">{r.createdAt}</div>
        </div>
      ),
    },
    {
      key: 'assetId',
      label: 'Thiết bị & Nội dung',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-semibold text-slate-900">{r.assetName || asset?.name || r.assetId}</div>
            <div className="text-xs text-slate-500">
              {r.assetCode || asset?.code || '—'} • {r.issueType}
            </div>
          </div>
        );
      },
    },
    {
      key: 'requestType',
      label: 'Loại yêu cầu',
      render: (r) => (
        <Badge tone={r.requestType === 'DAMAGE' ? 'red' : r.requestType === 'MAINTENANCE' ? 'blue' : 'amber'}>
          {r.requestType === 'DAMAGE'
            ? 'Báo hỏng'
            : r.requestType === 'MAINTENANCE'
              ? 'Bảo trì'
              : 'Sửa chữa'}
        </Badge>
      ),
    },
    {
      key: 'priority',
      label: 'Ưu tiên',
      render: (r) => {
        const meta = PRIORITY_META[r.priority] || PRIORITY_META.MEDIUM;
        return <Badge tone={meta.tone}>{meta.label}</Badge>;
      },
    },
    {
      key: 'status',
      label: 'Trạng thái xử lý',
      render: (r) => {
        const meta = REQUEST_STATUS_META[r.status] || REQUEST_STATUS_META.PENDING;
        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: 'managerNote',
      label: 'Phản hồi từ Quản lý',
      render: (r) => (
        <span className="text-xs text-slate-600 line-clamp-2 max-w-xs">
          {r.resolution || r.managerNote || 'Đang chờ tiếp nhận...'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Chi tiết',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => setDetailReq(r)}
          className="p-1.5 rounded-sm text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
          title="Xem chi tiết & phản hồi"
        >
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Yêu cầu bảo trì & sửa chữa"
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              disabled={myAssets.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Gửi yêu cầu mới
            </button>
          </div>
        }
      />

      {isApiSession && loading && apiRequests.length === 0 ? (
        <div className="bg-white rounded-sm border border-slate-200">
          <LoadingState message="Đang tải danh sách yêu cầu bảo trì..." />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={myRequests}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo mã YC, tên thiết bị..."
          filters={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(REQUEST_STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          }
        />
      )}

      {/* Create Request Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Gửi yêu cầu bảo trì / sửa chữa"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="emp-mnt-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-sm cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </>
        }
      >
        <form id="emp-mnt-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Thiết bị được cấp" required>
            <SearchableSelect
              value={form.assetId}
              onChange={(val) => setForm({ ...form, assetId: val })}
              placeholder="Nhập mã hoặc tên thiết bị được cấp..."
              emptyMessage="Bạn chưa có thiết bị được cấp"
              options={myAssets.map((a) => ({
                value: a.id,
                label: `${a.code} — ${a.name}`,
                sublabel: [a.brand, a.model, a.serialNumber].filter(Boolean).join(' • '),
                keywords: `${a.code} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''}`,
              }))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Loại yêu cầu" required>
              <select
                value={form.requestType}
                onChange={(e) => setForm({ ...form, requestType: e.target.value })}
                className={inputClassName()}
              >
                <option value="MAINTENANCE">Yêu cầu bảo trì định kỳ</option>
                <option value="REPAIR">Yêu cầu sửa chữa kỹ thuật</option>
              </select>
            </FormField>

            <FormField label="Mức độ ưu tiên">
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className={inputClassName()}
              >
                <option value="LOW">Thấp</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="HIGH">Cao</option>
                <option value="URGENT">Khẩn cấp</option>
              </select>
            </FormField>
          </div>

          <FormField label="Tiêu đề / Hạng mục" required>
            <input
              type="text"
              value={form.issueType}
              onChange={(e) => setForm({ ...form, issueType: e.target.value })}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Mô tả chi tiết nhu cầu" required>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Mô tả hạng mục cần bảo dưỡng hoặc lỗi cần sửa..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>

      {/* View Detail Modal */}
      <Modal
        isOpen={Boolean(detailReq)}
        onClose={() => setDetailReq(null)}
        title={`Chi tiết yêu cầu ${detailReq?.code || ''}`}
      >
        {detailReq && (
          <div className="space-y-3 text-xs text-slate-700">
            <div className="p-3.5 rounded-sm bg-slate-50 border border-slate-200 space-y-1.5">
              <div>
                <strong>Thiết bị:</strong>{' '}
                {detailReq.assetCode || assetMap[detailReq.assetId]?.code || '—'} —{' '}
                {detailReq.assetName || assetMap[detailReq.assetId]?.name || '—'}
              </div>
              <div>
                <strong>Nội dung:</strong> {detailReq.issueType}
              </div>
              <div>
                <strong>Mô tả:</strong> {detailReq.description}
              </div>
              <div>
                <strong>Thời gian gửi:</strong> {detailReq.createdAt}
              </div>
              <div>
                <strong>Cập nhật lần cuối:</strong> {detailReq.updatedAt}
              </div>
            </div>
            <div className="p-3.5 rounded-sm bg-blue-50 border border-blue-200 space-y-1.5">
              <div className="font-bold text-blue-900">Phản hồi từ Quản lý tài sản</div>
              <div>{detailReq.managerNote || 'Chưa có phản hồi từ quản lý.'}</div>
              {detailReq.resolution && (
                <div className="pt-1 text-emerald-800 font-medium">
                  <strong>Kết quả xử lý:</strong> {detailReq.resolution}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

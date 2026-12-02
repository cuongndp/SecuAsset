import { useMemo, useState } from 'react';
import { Eye, Plus, Wrench } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { PRIORITY_META, REQUEST_STATUS_META } from '../../utils/formatters';

export default function EmployeeMaintenanceRequests() {
  const { currentUser } = useAuth();
  const { assets, repairRequests, createRepairRequest } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailReq, setDetailReq] = useState(null);

  const myAssets = useMemo(
    () => assets.filter((a) => a.assignedUserId === currentUser?.id),
    [assets, currentUser]
  );

  const [form, setForm] = useState({
    assetId: '',
    requestType: 'MAINTENANCE',
    issueType: 'Bảo dưỡng định kỳ / Vệ sinh thiết bị',
    priority: 'MEDIUM',
    description: '',
  });

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);

  const myRequests = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return repairRequests.filter((r) => {
      if (r.requesterId !== currentUser?.id) return false;
      const asset = assetMap[r.assetId];
      const matchSearch =
        !kw ||
        r.code.toLowerCase().includes(kw) ||
        r.issueType.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [repairRequests, currentUser, search, statusFilter, assetMap]);

  const openCreateModal = () => {
    setForm({
      assetId: myAssets[0]?.id || '',
      requestType: 'MAINTENANCE',
      issueType: 'Bảo dưỡng định kỳ / Vệ sinh thiết bị',
      priority: 'MEDIUM',
      description: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.assetId || !form.description.trim()) {
      toast.error('Vui lòng chọn thiết bị và nhập nội dung yêu cầu.');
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
            <div className="font-semibold text-slate-900">{asset?.name || r.assetId}</div>
            <div className="text-xs text-slate-500">
              {asset?.code} • {r.issueType}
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
          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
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
        title="Yêu cầu Bảo trì & Sửa chữa"
        description="Gửi đề xuất bảo dưỡng định kỳ hoặc sửa chữa thiết bị và theo dõi phản hồi từ Quản lý tài sản."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            disabled={myAssets.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Gửi yêu cầu mới
          </button>
        }
      />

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
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg outline-none"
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
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="emp-mnt-form"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              Gửi yêu cầu
            </button>
          </>
        }
      >
        <form id="emp-mnt-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Thiết bị được cấp" required>
            <select
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className={inputClassName()}
            >
              {myAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {a.name}
                </option>
              ))}
            </select>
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
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div>
                <strong>Thiết bị:</strong> {assetMap[detailReq.assetId]?.code} —{' '}
                {assetMap[detailReq.assetId]?.name}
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
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 space-y-1.5">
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

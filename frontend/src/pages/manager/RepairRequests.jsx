import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Eye, Play, XCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { formatCurrencyVND, PRIORITY_META, REQUEST_STATUS_META } from '../../utils/formatters';

export default function ManagerRepairRequests() {
  const { currentUser } = useAuth();
  const { repairRequests, assets, users, updateRepairRequestStatus } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedReq, setSelectedReq] = useState(null);
  const [actionMode, setActionMode] = useState(null); // 'VIEW' | 'REJECT' | 'COMPLETE'
  const [noteInput, setNoteInput] = useState('');
  const [costInput, setCostInput] = useState('0');

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return repairRequests.filter((r) => {
      const asset = assetMap[r.assetId];
      const requester = userMap[r.requesterId];
      const matchSearch =
        !kw ||
        r.code.toLowerCase().includes(kw) ||
        r.issueType.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw) ||
        (requester?.fullName || '').toLowerCase().includes(kw);
      const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [repairRequests, search, statusFilter, assetMap, userMap]);

  const handleQuickStatus = (req, nextStatus) => {
    const defaultNotes = {
      APPROVED: 'Đã tiếp nhận yêu cầu sửa chữa, đang sắp xếp kỹ thuật viên.',
      IN_PROGRESS: 'Kỹ thuật viên đang tiến hành kiểm tra và sửa chữa thiết bị.',
    };
    updateRepairRequestStatus(
      req.id,
      { status: nextStatus, managerNote: defaultNotes[nextStatus] || req.managerNote },
      currentUser
    );
    toast.success(`Đã chuyển yêu cầu ${req.code} sang trạng thái ${REQUEST_STATUS_META[nextStatus]?.label}.`);
  };

  const openActionModal = (req, mode) => {
    setSelectedReq(req);
    setActionMode(mode);
    setNoteInput(mode === 'COMPLETE' ? req.resolution || '' : '');
    setCostInput(String(req.cost || 0));
  };

  const handleModalSubmit = (e) => {
    e.preventDefault();
    if (!noteInput.trim()) {
      toast.error(
        actionMode === 'REJECT' ? 'Vui lòng nhập lý do từ chối yêu cầu.' : 'Vui lòng ghi nhận kết quả xử lý.'
      );
      return;
    }

    if (actionMode === 'REJECT') {
      updateRepairRequestStatus(
        selectedReq.id,
        { status: 'REJECTED', managerNote: noteInput.trim() },
        currentUser
      );
      toast.warning(`Đã từ chối yêu cầu ${selectedReq.code}.`);
    } else if (actionMode === 'COMPLETE') {
      updateRepairRequestStatus(
        selectedReq.id,
        {
          status: 'COMPLETED',
          resolution: noteInput.trim(),
          cost: Number(costInput) || 0,
        },
        currentUser
      );
      toast.success(`Đã hoàn thành xử lý yêu cầu ${selectedReq.code}.`);
    }
    setSelectedReq(null);
    setActionMode(null);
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
      label: 'Thiết bị & Sự cố',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-semibold text-slate-900">{asset?.name || r.assetId}</div>
            <div className="text-xs text-slate-500">
              {asset?.code} • <span className="text-slate-700 font-medium">{r.issueType}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'requesterId',
      label: 'Người gửi',
      render: (r) => {
        const emp = userMap[r.requesterId];
        return (
          <div>
            <div className="text-xs font-semibold text-slate-800">{emp?.fullName || '—'}</div>
            <div className="text-[11px] text-slate-500">{emp?.email}</div>
          </div>
        );
      },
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
      label: 'Trạng thái',
      sortable: true,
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
      key: 'actions',
      label: 'Xử lý yêu cầu',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openActionModal(r, 'VIEW')}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
            title="Xem chi tiết"
          >
            <Eye className="w-4 h-4" />
          </button>
          {r.status === 'PENDING' && (
            <>
              <button
                type="button"
                onClick={() => handleQuickStatus(r, 'APPROVED')}
                className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                title="Tiếp nhận yêu cầu"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openActionModal(r, 'REJECT')}
                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                title="Từ chối yêu cầu"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
          {(r.status === 'APPROVED' || r.status === 'PENDING') && (
            <button
              type="button"
              onClick={() => handleQuickStatus(r, 'IN_PROGRESS')}
              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 cursor-pointer"
              title="Chuyển sang Đang xử lý"
            >
              <Play className="w-4 h-4" />
            </button>
          )}
          {(r.status === 'APPROVED' || r.status === 'IN_PROGRESS') && (
            <button
              type="button"
              onClick={() => openActionModal(r, 'COMPLETE')}
              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer"
              title="Hoàn thành & ghi kết quả"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Xử lý Yêu cầu Sửa chữa & Báo hỏng"
        description="Tiếp nhận, phân loại, từ chối hoặc cập nhật tiến độ xử lý các yêu cầu từ nhân viên."
      />

      <DataTable
        columns={columns}
        data={filtered}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo mã YC, thiết bị, nhân viên gửi..."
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

      {/* Detail / Action Modal */}
      <Modal
        isOpen={Boolean(selectedReq)}
        onClose={() => {
          setSelectedReq(null);
          setActionMode(null);
        }}
        title={
          actionMode === 'REJECT'
            ? `Từ chối yêu cầu ${selectedReq?.code}`
            : actionMode === 'COMPLETE'
              ? `Hoàn thành xử lý ${selectedReq?.code}`
              : `Chi tiết yêu cầu ${selectedReq?.code}`
        }
        footer={
          actionMode === 'VIEW' ? (
            <button
              type="button"
              onClick={() => {
                setSelectedReq(null);
                setActionMode(null);
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
            >
              Đóng
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedReq(null);
                  setActionMode(null);
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="req-action-form"
                className={`px-4 py-2 text-sm font-medium text-white rounded-lg cursor-pointer ${
                  actionMode === 'REJECT' ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {actionMode === 'REJECT' ? 'Xác nhận từ chối' : 'Hoàn thành yêu cầu'}
              </button>
            </>
          )
        }
      >
        {selectedReq && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div>
                <strong>Thiết bị:</strong> {assetMap[selectedReq.assetId]?.code} —{' '}
                {assetMap[selectedReq.assetId]?.name}
              </div>
              <div>
                <strong>Người gửi:</strong> {userMap[selectedReq.requesterId]?.fullName} (
                {userMap[selectedReq.requesterId]?.email})
              </div>
              <div>
                <strong>Loại sự cố:</strong> {selectedReq.issueType}
              </div>
              <div>
                <strong>Mô tả chi tiết:</strong> {selectedReq.description}
              </div>
              {selectedReq.imageName && (
                <div>
                  <strong>Tệp đính kèm:</strong> <span className="text-blue-700">{selectedReq.imageName}</span>
                </div>
              )}
              {selectedReq.managerNote && (
                <div>
                  <strong>Phản hồi quản lý:</strong> {selectedReq.managerNote}
                </div>
              )}
              {selectedReq.resolution && (
                <div>
                  <strong>Kết quả khắc phục:</strong> {selectedReq.resolution} (Chi phí:{' '}
                  {formatCurrencyVND(selectedReq.cost)})
                </div>
              )}
            </div>

            {actionMode !== 'VIEW' && (
              <form id="req-action-form" onSubmit={handleModalSubmit} className="space-y-4">
                <FormField
                  label={actionMode === 'REJECT' ? 'Lý do từ chối' : 'Kết quả xử lý / Khắc phục'}
                  required
                >
                  <textarea
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={
                      actionMode === 'REJECT'
                        ? 'Nhập lý do từ chối để nhân viên nắm thông tin...'
                        : 'Mô tả linh kiện đã thay, tình trạng thiết bị sau sửa chữa...'
                    }
                    className={inputClassName()}
                  />
                </FormField>

                {actionMode === 'COMPLETE' && (
                  <FormField label="Chi phí sửa chữa (VND)">
                    <input
                      type="number"
                      min="0"
                      step="50000"
                      value={costInput}
                      onChange={(e) => setCostInput(e.target.value)}
                      className={inputClassName()}
                    />
                  </FormField>
                )}
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { FileText, Plus, Printer, Send } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { formatDateVN, getTodayISO, HANDOVER_STATUS_META } from '../../utils/formatters';

export default function ManagerAssetAssignments() {
  const { currentUser } = useAuth();
  const { assets, users, departments, locations, assignments, assignAsset } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [handoverPreview, setHandoverPreview] = useState(null);

  const availableAssets = useMemo(() => assets.filter((a) => a.status === 'IN_STOCK'), [assets]);
  const activeEmployees = useMemo(() => users.filter((u) => u.status === 'ACTIVE'), [users]);

  const [form, setForm] = useState({
    assetId: '',
    employeeId: '',
    departmentId: '',
    locationId: '',
    assignedDate: getTodayISO(),
    note: '',
  });
  const [errors, setErrors] = useState({});

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const deptMap = useMemo(() => Object.fromEntries(departments.map((d) => [d.id, d.name])), [departments]);
  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const filteredAssignments = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return assignments.filter((asg) => {
      const asset = assetMap[asg.assetId];
      const emp = userMap[asg.employeeId];
      return (
        !kw ||
        asg.code.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw) ||
        (emp?.fullName || '').toLowerCase().includes(kw)
      );
    });
  }, [assignments, search, assetMap, userMap]);

  const openModal = () => {
    const firstAsset = availableAssets[0];
    const firstEmp = activeEmployees.find((u) => u.role === 'EMPLOYEE') || activeEmployees[0];
    setForm({
      assetId: firstAsset?.id || '',
      employeeId: firstEmp?.id || '',
      departmentId: firstEmp?.departmentId || departments[0]?.id || '',
      locationId: locations.find((l) => l.areaType !== 'Kho lưu trữ')?.id || locations[0]?.id || '',
      assignedDate: getTodayISO(),
      note: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleEmployeeChange = (empId) => {
    const emp = userMap[empId];
    setForm((prev) => ({
      ...prev,
      employeeId: empId,
      departmentId: emp?.departmentId || prev.departmentId,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.assetId) next.assetId = 'Vui lòng chọn tài sản trong kho.';
    if (!form.employeeId) next.employeeId = 'Vui lòng chọn nhân viên nhận.';
    if (!form.departmentId) next.departmentId = 'Vui lòng chọn phòng ban.';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    assignAsset(form, currentUser);
    toast.success('Đã cấp phát tài sản và tạo phiếu bàn giao cho nhân viên.');
    setModalOpen(false);
  };

  const columns = [
    {
      key: 'code',
      label: 'Số phiếu',
      sortable: true,
      render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.code}</span>,
    },
    {
      key: 'assetId',
      label: 'Tài sản cấp phát',
      render: (r) => {
        const asset = assetMap[r.assetId];
        return (
          <div>
            <div className="font-semibold text-slate-900">{asset?.name || r.assetId}</div>
            <div className="text-xs font-mono text-slate-500">{asset?.code}</div>
          </div>
        );
      },
    },
    {
      key: 'employeeId',
      label: 'Nhân viên nhận',
      render: (r) => {
        const emp = userMap[r.employeeId];
        return (
          <div>
            <div className="text-sm font-medium text-slate-900">{emp?.fullName || '—'}</div>
            <div className="text-xs text-slate-500">{deptMap[r.departmentId] || '—'}</div>
          </div>
        );
      },
    },
    {
      key: 'assignedDate',
      label: 'Ngày cấp phát',
      sortable: true,
      render: (r) => <span className="text-xs text-slate-600">{formatDateVN(r.assignedDate)}</span>,
    },
    {
      key: 'handoverStatus',
      label: 'Trạng thái bàn giao',
      render: (r) => {
        const meta = HANDOVER_STATUS_META[r.handoverStatus] || HANDOVER_STATUS_META.PENDING_CONFIRM;
        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      label: 'Phiếu bàn giao',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={() => setHandoverPreview(r)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-medium cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          Xem phiếu
        </button>
      ),
    },
  ];

  const previewAsset = handoverPreview ? assetMap[handoverPreview.assetId] : null;
  const previewEmp = handoverPreview ? userMap[handoverPreview.employeeId] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cấp phát & Bàn giao Tài sản"
        description={`Hiện có ${availableAssets.length} thiết bị sẵn sàng trong kho để cấp phát cho nhân viên và phòng ban.`}
        actions={
          <button
            type="button"
            onClick={openModal}
            disabled={availableAssets.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Lập phiếu cấp phát
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={filteredAssignments}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo số phiếu, mã tài sản, nhân viên..."
      />

      {/* Assign Asset Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Cấp phát tài sản & Tạo phiếu bàn giao"
        subtitle="Sau khi cấp phát, trạng thái thiết bị chuyển sang Đang sử dụng và gửi thông báo cho nhân viên xác nhận."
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
              form="assign-form"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Xác nhận cấp phát
            </button>
          </>
        }
      >
        <form id="assign-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Chọn tài sản trong kho" required error={errors.assetId}>
            <select
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              className={inputClassName(Boolean(errors.assetId))}
            >
              {availableAssets.length === 0 ? (
                <option value="">Không có tài sản trống trong kho</option>
              ) : (
                availableAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name} ({a.brand})
                  </option>
                ))
              )}
            </select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Nhân viên nhận tài sản" required error={errors.employeeId}>
              <select
                value={form.employeeId}
                onChange={(e) => handleEmployeeChange(e.target.value)}
                className={inputClassName(Boolean(errors.employeeId))}
              >
                {activeEmployees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Phòng ban sử dụng" required error={errors.departmentId}>
              <select
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className={inputClassName(Boolean(errors.departmentId))}
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Vị trí đặt thiết bị mới">
              <select
                value={form.locationId}
                onChange={(e) => setForm({ ...form, locationId: e.target.value })}
                className={inputClassName()}
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Ngày cấp phát">
              <input
                type="date"
                value={form.assignedDate}
                onChange={(e) => setForm({ ...form, assignedDate: e.target.value })}
                className={inputClassName()}
              />
            </FormField>
          </div>

          <FormField label="Nội dung bàn giao / Phụ kiện kèm theo">
            <textarea
              rows={3}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Ghi chú tình trạng thiết bị lúc bàn giao, dây nguồn, phụ kiện..."
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>

      {/* Handover Form Preview */}
      <Modal
        isOpen={Boolean(handoverPreview)}
        onClose={() => setHandoverPreview(null)}
        title={`Biên bản Bàn giao Tài sản — ${handoverPreview?.code || ''}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer no-print"
            >
              <Printer className="w-4 h-4" />
              In biên bản bàn giao
            </button>
          </>
        }
      >
        {handoverPreview && (
          <div className="space-y-4 text-sm text-slate-800">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase font-bold text-blue-700">SecuAM Enterprise</div>
                <div className="text-base font-bold text-slate-900">PHIẾU BÀN GIAO THIẾT BỊ AN NINH</div>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div>Số phiếu: {handoverPreview.code}</div>
                <div>Ngày lập: {formatDateVN(handoverPreview.assignedDate)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-slate-200">
                <div className="text-slate-500">Bên giao (Quản lý tài sản)</div>
                <div className="font-bold text-slate-900 mt-1">{handoverPreview.assignedBy}</div>
              </div>
              <div className="p-3 rounded-lg border border-slate-200">
                <div className="text-slate-500">Bên nhận (Nhân viên / Phòng ban)</div>
                <div className="font-bold text-slate-900 mt-1">
                  {previewEmp?.fullName} — {deptMap[handoverPreview.departmentId]}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div>
                <strong>Mã tài sản:</strong> {previewAsset?.code}
              </div>
              <div>
                <strong>Tên thiết bị:</strong> {previewAsset?.name}
              </div>
              <div>
                <strong>Model / Serial:</strong> {previewAsset?.model} / {previewAsset?.serialNumber}
              </div>
              <div>
                <strong>Vị trí lắp đặt:</strong> {locMap[handoverPreview.locationId] || '—'}
              </div>
              <div>
                <strong>Ghi chú bàn giao:</strong> {handoverPreview.note}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs text-slate-600">
              <div>
                <div className="font-bold text-slate-800">ĐẠI DIỆN BÊN GIAO</div>
                <div className="mt-8 italic">{handoverPreview.assignedBy}</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">NGƯỜI NHẬN TÀI SẢN</div>
                <div className="mt-8 italic">{previewEmp?.fullName}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

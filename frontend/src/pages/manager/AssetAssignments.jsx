import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Loader2, Plus, Printer, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getAssetsApi } from '../../services/assetService';
import { createAssignmentApi, getAssignmentsApi } from '../../services/assignmentService';
import { getDepartmentsApi, getManagerOptionsApi } from '../../services/departmentService';
import { getLocationsApi } from '../../services/locationService';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable } from '../../components/tables/DataTable';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import { formatDateVN, getTodayISO, HANDOVER_STATUS_META } from '../../utils/formatters';

export default function ManagerAssetAssignments() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, users, departments, locations, assignments, assignAsset } = useData();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [handoverPreview, setHandoverPreview] = useState(null);

  const [apiAssignments, setApiAssignments] = useState([]);
  const [apiAvailableAssets, setApiAvailableAssets] = useState([]);
  const [apiEmployees, setApiEmployees] = useState([]);
  const [apiDepartments, setApiDepartments] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadFormOptions = useCallback(async () => {
    if (!isApiSession) return;
    try {
      const [stockAssets, empOpts, depts, locs] = await Promise.all([
        getAssetsApi({ status: 'IN_STOCK' }),
        getManagerOptionsApi(),
        getDepartmentsApi({ status: 'ACTIVE' }),
        getLocationsApi({ status: 'ACTIVE' }),
      ]);
      setApiAvailableAssets(stockAssets);
      setApiEmployees(
        (empOpts || []).map((u) => ({
          id: u.userId,
          employeeCode: u.employeeCode || '',
          fullName: u.fullName,
          email: u.email || u.username || '',
          position: u.position || '',
          departmentId: u.departmentId ?? null,
          role: u.role,
          status: u.status || 'ACTIVE',
        }))
      );
      setApiDepartments(depts);
      setApiLocations(locs);
    } catch {
      // Bỏ qua nếu không tải được danh mục phụ trợ
    }
  }, [isApiSession]);

  const loadApiAssignments = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingList(true);
    try {
      const list = await getAssignmentsApi(search);
      setApiAssignments(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh sách phiếu cấp phát.');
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
      loadApiAssignments();
    }, 200);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiAssignments]);

  const availableAssets = useMemo(
    () => (isApiSession ? apiAvailableAssets : assets.filter((a) => a.status === 'IN_STOCK')),
    [isApiSession, apiAvailableAssets, assets]
  );
  const activeEmployees = useMemo(
    () => (isApiSession ? apiEmployees : users.filter((u) => u.status === 'ACTIVE')),
    [isApiSession, apiEmployees, users]
  );
  const departmentsList = isApiSession ? apiDepartments : departments;
  const locationsList = isApiSession ? apiLocations : locations;

  const [form, setForm] = useState({
    assetId: '',
    employeeId: '',
    departmentId: '',
    locationId: '',
    assignedDate: getTodayISO(),
    note: '',
  });
  const [errors, setErrors] = useState({});

  const assetMap = useMemo(
    () => Object.fromEntries(assets.map((a) => [String(a.id), a])),
    [assets]
  );
  const userMap = useMemo(
    () => Object.fromEntries(activeEmployees.map((u) => [String(u.id), u])),
    [activeEmployees]
  );
  const deptMap = useMemo(
    () => Object.fromEntries(departmentsList.map((d) => [String(d.id), d.name])),
    [departmentsList]
  );
  const locMap = useMemo(
    () => Object.fromEntries(locationsList.map((l) => [String(l.id), l.name])),
    [locationsList]
  );

  const filteredAssignments = useMemo(() => {
    if (isApiSession) return apiAssignments;
    const kw = search.trim().toLowerCase();
    return assignments.filter((asg) => {
      const asset = assetMap[String(asg.assetId)];
      const emp = userMap[String(asg.employeeId)];
      return (
        !kw ||
        asg.code.toLowerCase().includes(kw) ||
        (asset?.code || '').toLowerCase().includes(kw) ||
        (asset?.name || '').toLowerCase().includes(kw) ||
        (emp?.fullName || '').toLowerCase().includes(kw)
      );
    });
  }, [isApiSession, apiAssignments, assignments, search, assetMap, userMap]);

  const filteredEmployees = useMemo(() => {
    if (!form.departmentId) return activeEmployees;
    return activeEmployees.filter(
      (u) => String(u.departmentId ?? '') === String(form.departmentId)
    );
  }, [activeEmployees, form.departmentId]);

  const openModal = () => {
    setForm({
      assetId: '',
      employeeId: '',
      departmentId: '',
      locationId: '',
      assignedDate: getTodayISO(),
      note: '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleDepartmentChange = (deptId) => {
    setForm((prev) => {
      const currentEmp = prev.employeeId ? userMap[String(prev.employeeId)] : null;
      const keepEmployee =
        !deptId ||
        (currentEmp && String(currentEmp.departmentId ?? '') === String(deptId));
      return {
        ...prev,
        departmentId: deptId,
        employeeId: keepEmployee ? prev.employeeId : '',
      };
    });
    setErrors((prev) => ({ ...prev, departmentId: '' }));
  };

  const handleEmployeeChange = (empId) => {
    const emp = userMap[String(empId)];
    setForm((prev) => ({
      ...prev,
      employeeId: empId,
      departmentId:
        prev.departmentId || (empId && emp?.departmentId ? String(emp.departmentId) : ''),
    }));
    setErrors((prev) => ({
      ...prev,
      employeeId: '',
      departmentId: empId && emp?.departmentId ? '' : prev.departmentId,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.assetId) next.assetId = 'Vui lòng chọn tài sản trong kho.';
    if (!form.employeeId) next.employeeId = 'Vui lòng chọn nhân viên nhận.';
    if (!form.departmentId) next.departmentId = 'Vui lòng chọn phòng ban.';
    if (Object.keys(next).length) {
      setErrors(next);
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        const created = await createAssignmentApi(form);
        toast.success(`Đã lập phiếu cấp phát ${created.code} cho nhân viên.`);
        setModalOpen(false);
        await Promise.all([loadApiAssignments(), loadFormOptions()]);
      } catch (err) {
        toast.error(err?.message || 'Không thể cấp phát tài sản.');
      } finally {
        setSubmitting(false);
      }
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
      key: 'employeeId',
      label: 'Nhân viên nhận',
      render: (r) => {
        const emp = userMap[String(r.employeeId)];
        return (
          <div>
            <div className="text-sm font-medium text-slate-900">{r.employeeName || emp?.fullName || '—'}</div>
            <div className="text-xs text-slate-500">{r.departmentName || deptMap[String(r.departmentId)] || '—'}</div>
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
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-xs font-medium cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          Xem phiếu
        </button>
      ),
    },
  ];

  const previewAsset = handoverPreview ? assetMap[String(handoverPreview.assetId)] : null;
  const previewEmp = handoverPreview ? userMap[String(handoverPreview.employeeId)] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cấp phát & Bàn giao Tài sản"
        description={`Hiện có ${availableAssets.length} thiết bị sẵn sàng trong kho để cấp phát cho nhân viên và phòng ban.`}
        actions={
          <div className="flex items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={() => {
                  loadApiAssignments();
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
              disabled={availableAssets.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Lập phiếu cấp phát
            </button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={filteredAssignments}
        loading={isApiSession && loadingList}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo số phiếu, mã tài sản, nhân viên..."
      />

      {/* Assign Asset Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Cấp phát tài sản & Tạo phiếu bàn giao"
        subtitle="Sau khi cấp phát, trạng thái thiết bị chuyển sang Đang sử dụng và gửi thông báo cho nhân viên xác nhận."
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
              form="assign-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Xác nhận cấp phát
            </button>
          </>
        }
      >
        <form id="assign-form" onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Chọn tài sản trong kho" required error={errors.assetId}>
            <SearchableSelect
              value={form.assetId}
              onChange={(val) => {
                setForm({ ...form, assetId: val });
                if (errors.assetId) setErrors((prev) => ({ ...prev, assetId: '' }));
              }}
              hasError={Boolean(errors.assetId)}
              placeholder="Nhập mã hoặc tên thiết bị để tìm..."
              emptyMessage="Không có tài sản trống trong kho"
              options={availableAssets.map((a) => ({
                value: a.id,
                label: `${a.code} — ${a.name}`,
                sublabel: [a.brand, a.model, a.serialNumber].filter(Boolean).join(' • '),
                keywords: `${a.code} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''}`,
              }))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Phòng ban sử dụng" required error={errors.departmentId}>
              <SearchableSelect
                value={form.departmentId}
                onChange={handleDepartmentChange}
                hasError={Boolean(errors.departmentId)}
                placeholder="Chọn hoặc nhập mã / tên phòng ban..."
                emptyMessage="Chưa có dữ liệu phòng ban"
                options={departmentsList.map((d) => ({
                  value: d.id,
                  label: d.code ? `${d.code} — ${d.name}` : d.name,
                  keywords: `${d.code || ''} ${d.name || ''}`,
                }))}
              />
            </FormField>

            <FormField label="Nhân viên nhận tài sản" required error={errors.employeeId}>
              <SearchableSelect
                value={form.employeeId}
                onChange={handleEmployeeChange}
                hasError={Boolean(errors.employeeId)}
                placeholder={
                  form.departmentId
                    ? 'Nhập mã NV, họ tên trong phòng ban...'
                    : 'Chọn phòng ban trước hoặc nhập tên NV...'
                }
                emptyMessage={
                  form.departmentId
                    ? 'Phòng ban này chưa có nhân viên hoạt động'
                    : 'Không có nhân viên đang hoạt động'
                }
                options={filteredEmployees.map((u) => {
                  const deptLabel = !form.departmentId && u.departmentId ? deptMap[String(u.departmentId)] : '';
                  return {
                    value: u.id,
                    label: u.employeeCode ? `${u.employeeCode} — ${u.fullName}` : u.fullName,
                    sublabel: [deptLabel, u.position, u.email].filter(Boolean).join(' • '),
                    keywords: `${u.employeeCode || ''} ${u.fullName || ''} ${u.email || ''} ${deptLabel}`,
                  };
                })}
              />
            </FormField>

            <FormField label="Vị trí đặt thiết bị mới">
              <SearchableSelect
                value={form.locationId}
                onChange={(val) => setForm({ ...form, locationId: val })}
                placeholder="Chọn hoặc nhập mã / tên vị trí..."
                emptyMessage="Chưa có vị trí"
                options={locationsList.map((l) => ({
                  value: l.id,
                  label: l.code ? `${l.code} — ${l.name}` : l.name,
                  sublabel: l.areaType || '',
                  keywords: `${l.code || ''} ${l.name || ''} ${l.areaType || ''}`,
                }))}
              />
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
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer no-print"
            >
              <Printer className="w-4 h-4" />
              In biên bản bàn giao
            </button>
          </>
        }
      >
        {handoverPreview && (
          <div className="space-y-4 text-sm text-slate-800">
            <div className="p-4 rounded-sm bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase font-bold text-blue-700">Hệ thống Quản lý Tài sản SecuAM</div>
                <div className="text-base font-bold text-slate-900">PHIẾU BÀN GIAO THIẾT BỊ AN NINH</div>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div>Số phiếu: {handoverPreview.code}</div>
                <div>Ngày lập: {formatDateVN(handoverPreview.assignedDate)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-sm border border-slate-200">
                <div className="text-slate-500">Bên giao (Quản lý tài sản)</div>
                <div className="font-bold text-slate-900 mt-1">{handoverPreview.assignedBy}</div>
              </div>
              <div className="p-3 rounded-sm border border-slate-200">
                <div className="text-slate-500">Bên nhận (Nhân viên / Phòng ban)</div>
                <div className="font-bold text-slate-900 mt-1">
                  {handoverPreview.employeeName || previewEmp?.fullName || '—'} —{' '}
                  {handoverPreview.departmentName || deptMap[String(handoverPreview.departmentId)] || '—'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-sm border border-slate-200 space-y-2 text-xs">
              <div>
                <strong>Mã tài sản:</strong> {handoverPreview.assetCode || previewAsset?.code || '—'}
              </div>
              <div>
                <strong>Tên thiết bị:</strong> {handoverPreview.assetName || previewAsset?.name || '—'}
              </div>
              <div>
                <strong>Model / Serial:</strong> {handoverPreview.assetModel || previewAsset?.model || '—'} /{' '}
                {handoverPreview.assetSerial || previewAsset?.serialNumber || '—'}
              </div>
              <div>
                <strong>Vị trí lắp đặt:</strong>{' '}
                {handoverPreview.locationName || locMap[String(handoverPreview.locationId)] || '—'}
              </div>
              <div>
                <strong>Ghi chú bàn giao:</strong> {handoverPreview.note || '—'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs text-slate-600">
              <div>
                <div className="font-bold text-slate-800">ĐẠI DIỆN BÊN GIAO</div>
                <div className="mt-8 italic">{handoverPreview.assignedBy}</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">NGƯỜI NHẬN TÀI SẢN</div>
                <div className="mt-8 italic">{handoverPreview.employeeName || previewEmp?.fullName || '—'}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Plus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  ASSET_STATUS_META,
  formatDateVN,
  STOCKTAKE_RESULT_META,
} from '../../utils/formatters';

export default function ManagerInventory() {
  const { currentUser } = useAuth();
  const {
    stocktakes,
    assets,
    locations,
    createStocktake,
    updateStocktakeItem,
    completeStocktake,
  } = useData();
  const { toast } = useToast();

  const [selectedId, setSelectedId] = useState(stocktakes[0]?.id || '');
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');

  const activeStocktake = useMemo(
    () => stocktakes.find((s) => s.id === selectedId) || stocktakes[0],
    [stocktakes, selectedId]
  );

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [a.id, a])), [assets]);
  const locMap = useMemo(() => Object.fromEntries(locations.map((l) => [l.id, l.name])), [locations]);

  const summary = useMemo(() => {
    const items = activeStocktake?.items || [];
    return {
      total: items.length,
      match: items.filter((i) => i.result === 'MATCH').length,
      mismatch: items.filter((i) => i.result === 'MISMATCH_LOCATION' || i.result === 'MISMATCH_STATUS').length,
      missing: items.filter((i) => i.result === 'MISSING').length,
    };
  }, [activeStocktake]);

  const handleFieldUpdate = (item, nextLocId, nextActualStatus, nextNote) => {
    if (!activeStocktake) return;
    let result = 'MATCH';
    if (nextActualStatus === 'MISSING') {
      result = 'MISSING';
    } else if (nextLocId !== item.expectedLocationId) {
      result = 'MISMATCH_LOCATION';
    } else if (nextActualStatus !== item.expectedStatus) {
      result = 'MISMATCH_STATUS';
    }
    updateStocktakeItem(activeStocktake.id, item.assetId, {
      actualLocationId: nextLocId,
      actualStatus: nextActualStatus,
      note: nextNote,
      result,
    });
  };

  const handleCreateStocktake = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Vui lòng nhập tên đợt kiểm kê.');
      return;
    }
    createStocktake({ title: title.trim() }, currentUser);
    toast.success('Đã khởi tạo kỳ kiểm kê tài sản mới.');
    setModalOpen(false);
    setTitle('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kiểm kê Tài sản"
        description="Đối chiếu vị trí và tình trạng thực tế của thiết bị an ninh so với dữ liệu trên hệ thống."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeStocktake?.id || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl outline-none"
            >
              {stocktakes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo đợt kiểm kê
            </button>
          </div>
        }
      />

      {activeStocktake && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Tổng thiết bị kiểm kê" value={summary.total} tone="navy" icon={ClipboardCheck} />
            <StatCard title="Khớp dữ liệu" value={summary.match} tone="emerald" />
            <StatCard title="Sai vị trí / Trạng thái" value={summary.mismatch} tone="amber" />
            <StatCard title="Thiếu / Chưa tìm thấy" value={summary.missing} tone="red" />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-700">{activeStocktake.code}</span>
                  <Badge tone={activeStocktake.status === 'COMPLETED' ? 'emerald' : 'amber'}>
                    {activeStocktake.status === 'COMPLETED' ? 'Đã chốt kiểm kê' : 'Đang kiểm kê'}
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-1">{activeStocktake.title}</h3>
                <p className="text-xs text-slate-500">
                  Ngày lập: {formatDateVN(activeStocktake.createdDate)} • Người phụ trách: {activeStocktake.auditor}
                </p>
              </div>
              {activeStocktake.status !== 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => {
                    completeStocktake(activeStocktake.id, currentUser);
                    toast.success(`Đã lưu và chốt kết quả kiểm kê ${activeStocktake.code}.`);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Lưu & Chốt kỳ kiểm kê
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <th className="px-4 py-3">Tài sản</th>
                    <th className="px-4 py-3">Hệ thống (Vị trí / TT)</th>
                    <th className="px-4 py-3">Vị trí thực tế</th>
                    <th className="px-4 py-3">Tình trạng thực tế</th>
                    <th className="px-4 py-3">Kết quả đối chiếu</th>
                    <th className="px-4 py-3">Ghi chú kiểm kê</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {activeStocktake.items.map((item) => {
                    const asset = assetMap[item.assetId];
                    const resMeta = STOCKTAKE_RESULT_META[item.result] || STOCKTAKE_RESULT_META.MATCH;
                    const disabled = activeStocktake.status === 'COMPLETED';
                    return (
                      <tr key={item.assetId} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 text-sm">{asset?.name || item.assetId}</div>
                          <div className="font-mono text-blue-700">{asset?.code}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{locMap[item.expectedLocationId] || '—'}</div>
                          <div className="text-slate-500 mt-0.5">
                            {ASSET_STATUS_META[item.expectedStatus]?.label || item.expectedStatus}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={disabled}
                            value={item.actualLocationId}
                            onChange={(e) =>
                              handleFieldUpdate(item, e.target.value, item.actualStatus, item.note)
                            }
                            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                          >
                            <option value="">-- Không thấy tại chỗ --</option>
                            {locations.map((l) => (
                              <option key={l.id} value={l.id}>
                                {l.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            disabled={disabled}
                            value={item.actualStatus}
                            onChange={(e) =>
                              handleFieldUpdate(item, item.actualLocationId, e.target.value, item.note)
                            }
                            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                          >
                            {Object.entries(ASSET_STATUS_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                            <option value="MISSING">Thất lạc / Thiếu</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={resMeta.tone} dot>
                            {resMeta.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            disabled={disabled}
                            value={item.note || ''}
                            onChange={(e) =>
                              handleFieldUpdate(
                                item,
                                item.actualLocationId,
                                item.actualStatus,
                                e.target.value
                              )
                            }
                            placeholder="Nhập ghi chú..."
                            className="w-48 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Khởi tạo kỳ kiểm kê tài sản mới"
        size="md"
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
              form="stk-form"
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg cursor-pointer"
            >
              Tạo kỳ kiểm kê
            </button>
          </>
        }
      >
        <form id="stk-form" onSubmit={handleCreateStocktake} className="space-y-4">
          <FormField label="Tên đợt kiểm kê" required>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Kiểm kê cuối năm 2026 - Tòa nhà A"
              className={inputClassName()}
            />
          </FormField>
          <p className="text-xs text-slate-500">
            Hệ thống sẽ tự động lấy danh sách tất cả tài sản chưa thanh lý vào bảng đối chiếu kiểm kê.
          </p>
        </form>
      </Modal>
    </div>
  );
}

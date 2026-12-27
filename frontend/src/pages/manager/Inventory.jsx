import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Loader2, Plus, QrCode, RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getLocationsApi } from '../../services/locationService';
import {
  completeStocktakeApi,
  createStocktakeApi,
  getStocktakesApi,
  updateStocktakeItemApi,
} from '../../services/stocktakeService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/dashboard/StatCard';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingState } from '../../components/common/LoadingState';
import { Modal } from '../../components/common/Modal';
import { QrScannerModal } from '../../components/common/QrScannerModal';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import {
  ASSET_STATUS_META,
  formatDateVN,
  STOCKTAKE_RESULT_META,
} from '../../utils/formatters';

export default function ManagerInventory() {
  const { currentUser, isApiSession } = useAuth();
  const {
    stocktakes,
    assets,
    locations,
    createStocktake,
    updateStocktakeItem,
    completeStocktake,
  } = useData();
  const { toast } = useToast();

  const [apiStocktakes, setApiStocktakes] = useState([]);
  const [apiLocations, setApiLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);

  const [selectedId, setSelectedId] = useState(() => (isApiSession ? '' : stocktakes[0]?.id || ''));
  const [modalOpen, setModalOpen] = useState(false);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [highlightedAssetId, setHighlightedAssetId] = useState(null);
  const [title, setTitle] = useState('');

  const loadApiData = useCallback(async () => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const [stkList, locList] = await Promise.all([
        getStocktakesApi(),
        getLocationsApi({ status: 'ACTIVE' }),
      ]);
      setApiStocktakes(stkList);
      setApiLocations(locList);
      setSelectedId((prev) =>
        stkList.some((s) => String(s.id) === String(prev)) ? prev : stkList[0]?.id || ''
      );
    } catch (err) {
      toast.error(err?.message || 'Không thể tải dữ liệu kiểm kê.');
    } finally {
      setLoading(false);
    }
  }, [isApiSession, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadApiData();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadApiData]);

  const stocktakesList = isApiSession ? apiStocktakes : stocktakes;
  const locationsList = isApiSession ? apiLocations : locations;

  const activeStocktake = useMemo(
    () => stocktakesList.find((s) => String(s.id) === String(selectedId)) || stocktakesList[0],
    [stocktakesList, selectedId]
  );

  const assetMap = useMemo(() => Object.fromEntries(assets.map((a) => [String(a.id), a])), [assets]);
  const locMap = useMemo(
    () => Object.fromEntries(locationsList.map((l) => [String(l.id), l.name])),
    [locationsList]
  );

  const summary = useMemo(() => {
    const items = activeStocktake?.items || [];
    return {
      total: items.length,
      match: items.filter((i) => i.result === 'MATCH').length,
      mismatch: items.filter((i) => i.result === 'MISMATCH_LOCATION' || i.result === 'MISMATCH_STATUS').length,
      missing: items.filter((i) => i.result === 'MISSING').length,
    };
  }, [activeStocktake]);

  const computeResult = (item, nextLocId, nextActualStatus) => {
    if (nextActualStatus === 'MISSING' || !nextLocId) return 'MISSING';
    if (String(nextLocId) !== String(item.expectedLocationId)) return 'MISMATCH_LOCATION';
    if (nextActualStatus !== item.expectedStatus) return 'MISMATCH_STATUS';
    return 'MATCH';
  };

  const handleFieldUpdate = async (item, nextLocId, nextActualStatus, nextNote, persistToApi = true) => {
    if (!activeStocktake) return;
    const nextResult = computeResult(item, nextLocId, nextActualStatus);

    if (isApiSession) {
      setApiStocktakes((prev) =>
        prev.map((stk) =>
          String(stk.id) !== String(activeStocktake.id)
            ? stk
            : {
                ...stk,
                items: stk.items.map((it) =>
                  String(it.assetId) !== String(item.assetId)
                    ? it
                    : {
                        ...it,
                        actualLocationId: nextLocId,
                        actualStatus: nextActualStatus,
                        note: nextNote,
                        result: nextResult,
                      }
                ),
              }
        )
      );

      if (!persistToApi) return;

      try {
        const updatedItem = await updateStocktakeItemApi(activeStocktake.id, item.assetId, {
          actualLocationId: nextLocId,
          actualStatus: nextActualStatus,
          note: nextNote,
        });
        setApiStocktakes((prev) =>
          prev.map((stk) =>
            String(stk.id) !== String(activeStocktake.id)
              ? stk
              : {
                  ...stk,
                  items: stk.items.map((it) =>
                    String(it.assetId) === String(item.assetId) ? updatedItem : it
                  ),
                }
          )
        );
      } catch (err) {
        toast.error(err?.message || 'Không thể lưu kết quả đối chiếu.');
      }
      return;
    }

    updateStocktakeItem(activeStocktake.id, item.assetId, {
      actualLocationId: nextLocId,
      actualStatus: nextActualStatus,
      note: nextNote,
      result: nextResult,
    });
  };

  const handleCreateStocktake = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Vui lòng nhập tên đợt kiểm kê.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        const created = await createStocktakeApi(title.trim());
        setApiStocktakes((prev) => [created, ...prev]);
        setSelectedId(created.id);
        toast.success(`Đã khởi tạo kỳ kiểm kê ${created.code} (${created.items.length} thiết bị).`);
        setModalOpen(false);
        setTitle('');
      } catch (err) {
        toast.error(err?.message || 'Không thể khởi tạo kỳ kiểm kê.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    createStocktake({ title: title.trim() }, currentUser);
    toast.success('Đã khởi tạo kỳ kiểm kê tài sản mới.');
    setModalOpen(false);
    setTitle('');
  };

  const handleCompleteStocktake = async () => {
    if (!activeStocktake) return;
    if (isApiSession) {
      setCompleting(true);
      try {
        const updated = await completeStocktakeApi(activeStocktake.id);
        setApiStocktakes((prev) =>
          prev.map((stk) => (String(stk.id) === String(updated.id) ? updated : stk))
        );
        toast.success(`Đã lưu và chốt kết quả kiểm kê ${updated.code}.`);
      } catch (err) {
        toast.error(err?.message || 'Không thể chốt kỳ kiểm kê.');
      } finally {
        setCompleting(false);
      }
      return;
    }

    completeStocktake(activeStocktake.id, currentUser);
    toast.success(`Đã lưu và chốt kết quả kiểm kê ${activeStocktake.code}.`);
  };

  if (isApiSession && loading && stocktakesList.length === 0) {
    return <LoadingState message="Đang tải dữ liệu kiểm kê tài sản..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kiểm kê Tài sản"
        description="Đối chiếu vị trí và tình trạng thực tế của thiết bị an ninh so với dữ liệu trên hệ thống."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isApiSession && (
              <button
                type="button"
                onClick={loadApiData}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            )}
            {stocktakesList.length > 0 && (
              <select
                value={activeStocktake?.id || ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none"
              >
                {stocktakesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tạo đợt kiểm kê
            </button>
          </div>
        }
      />

      {!activeStocktake ? (
        <div className="bg-white rounded-sm border border-slate-200 p-8">
          <EmptyState
            title="Chưa có đợt kiểm kê nào"
            description="Nhấn 'Tạo đợt kiểm kê' để tự động lấy toàn bộ thiết bị chưa thanh lý vào bảng đối chiếu."
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Tổng thiết bị kiểm kê" value={summary.total} tone="navy" icon={ClipboardCheck} />
            <StatCard title="Khớp dữ liệu" value={summary.match} tone="emerald" />
            <StatCard title="Sai vị trí / Trạng thái" value={summary.mismatch} tone="amber" />
            <StatCard title="Thiếu / Chưa tìm thấy" value={summary.missing} tone="red" />
          </div>

          <div className="bg-white rounded-sm border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-700">{activeStocktake.code}</span>
                  <Badge tone={activeStocktake.status === 'COMPLETED' ? 'emerald' : 'amber'}>
                    {activeStocktake.status === 'COMPLETED' ? 'Đã chốt kiểm kê' : 'Đang kiểm kê'}
                  </Badge>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 mt-1">{activeStocktake.title}</h3>
                <p className="text-xs text-slate-500">
                  Ngày lập: {formatDateVN(activeStocktake.createdDate)} • Người phụ trách: {activeStocktake.auditor}
                </p>
              </div>
              {activeStocktake.status !== 'COMPLETED' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQrScanOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-blue-700" />
                    Quét QR đối chiếu
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteStocktake}
                    disabled={completing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {completing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    Lưu & Chốt kỳ kiểm kê
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-700">
                    <th className="px-3 py-2 border-r border-slate-200/70">Tài sản</th>
                    <th className="px-3 py-2 border-r border-slate-200/70">Hệ thống (Vị trí / TT)</th>
                    <th className="px-3 py-2 border-r border-slate-200/70">Vị trí thực tế</th>
                    <th className="px-3 py-2 border-r border-slate-200/70">Tình trạng thực tế</th>
                    <th className="px-3 py-2 border-r border-slate-200/70">Kết quả đối chiếu</th>
                    <th className="px-3 py-2">Ghi chú kiểm kê</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/75 text-xs">
                  {activeStocktake.items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                        Đợt kiểm kê này chưa có thiết bị nào.
                      </td>
                    </tr>
                  ) : (
                    activeStocktake.items.map((item) => {
                      const asset = assetMap[String(item.assetId)];
                      const resMeta = STOCKTAKE_RESULT_META[item.result] || STOCKTAKE_RESULT_META.MATCH;
                      const disabled = activeStocktake.status === 'COMPLETED';
                      return (
                        <tr
                          key={item.assetId}
                          id={`stocktake-row-${item.assetId}`}
                          className={`hover:bg-slate-50 transition-colors ${
                            String(highlightedAssetId) === String(item.assetId)
                              ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-300'
                              : ''
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 text-sm">
                              {item.assetName || asset?.name || item.assetId}
                            </div>
                            <div className="font-mono text-blue-700">{item.assetCode || asset?.code}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800">
                              {item.expectedLocationName || locMap[String(item.expectedLocationId)] || '—'}
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {ASSET_STATUS_META[item.expectedStatus]?.label || item.expectedStatus}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={disabled}
                              value={item.actualLocationId}
                              onChange={(e) =>
                                handleFieldUpdate(item, e.target.value, item.actualStatus, item.note, true)
                              }
                              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-sm text-xs outline-none"
                            >
                              <option value="">-- Không thấy tại chỗ --</option>
                              {locationsList.map((l) => (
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
                                handleFieldUpdate(item, item.actualLocationId, e.target.value, item.note, true)
                              }
                              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-sm text-xs outline-none"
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
                                  e.target.value,
                                  !isApiSession
                                )
                              }
                              onBlur={(e) => {
                                if (isApiSession) {
                                  handleFieldUpdate(
                                    item,
                                    item.actualLocationId,
                                    item.actualStatus,
                                    e.target.value,
                                    true
                                  );
                                }
                              }}
                              placeholder="Nhập ghi chú..."
                              className="w-48 px-2.5 py-1.5 bg-white border border-slate-300 rounded-sm text-xs outline-none"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Khởi tạo kỳ kiểm kê tài sản mới"
        size="md"
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="stk-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-sm cursor-pointer disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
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

      <QrScannerModal
        isOpen={qrScanOpen}
        onClose={() => setQrScanOpen(false)}
        title="Quét QR đối chiếu kiểm kê"
        selectLabel="Tìm & Đối chiếu thiết bị này"
        onSelectAsset={(asset) => {
          const foundItem = activeStocktake?.items?.find(
            (it) => String(it.assetId) === String(asset.id)
          );
          if (!foundItem) {
            toast.warning(`Thiết bị ${asset.code} không nằm trong danh sách đợt kiểm kê hiện tại.`);
            return;
          }
          setHighlightedAssetId(asset.id);
          toast.success(`Đã định vị thiết bị ${asset.code} — ${asset.name} trong bảng kiểm kê.`);
          setTimeout(() => {
            document
              .getElementById(`stocktake-row-${asset.id}`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 100);
        }}
      />
    </div>
  );
}

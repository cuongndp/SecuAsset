import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FolderTree, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { createCategoryApi, getCategoriesApi } from '../../services/categoryService';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingState } from '../../components/common/LoadingState';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';
import { formatCurrencyVND } from '../../utils/formatters';

export default function ManagerAssetCategories() {
  const { currentUser, isApiSession } = useAuth();
  const { categories, assets, createCategory } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [apiCategories, setApiCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', prefix: '', depreciationYears: 5, description: '' });

  const loadApiCategories = useCallback(async (force = false) => {
    if (!isApiSession) return;
    setLoading(true);
    try {
      const list = await getCategoriesApi({ status: 'ALL', force: force === true });
      setApiCategories(list);
    } catch (err) {
      toast.error(err?.message || 'Không thể tải danh mục thiết bị từ API.');
    } finally {
      setLoading(false);
    }
  }, [isApiSession, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    let active = true;
    getCategoriesApi({ status: 'ALL' })
      .then((list) => {
        if (active) setApiCategories(list);
      })
      .catch((err) => {
        if (active) toast.error(err?.message || 'Không thể tải danh mục thiết bị từ API.');
      });
    return () => {
      active = false;
    };
  }, [isApiSession, toast]);

  const categoryStats = useMemo(() => {
    if (isApiSession) {
      return apiCategories.map((cat) => ({
        ...cat,
        total: cat.assetCount ?? 0,
        totalValue: Number(cat.totalValue ?? 0),
        inUse: cat.inUseCount ?? 0,
        inStock: cat.inStockCount ?? 0,
        issueCount: cat.issueCount ?? 0,
      }));
    }

    return categories.map((cat) => {
      const catAssets = assets.filter((a) => a.categoryId === cat.id);
      const totalValue = catAssets.reduce((sum, a) => sum + Number(a.value || 0), 0);
      const inUse = catAssets.filter((a) => a.status === 'IN_USE').length;
      const inStock = catAssets.filter((a) => a.status === 'IN_STOCK').length;
      const issueCount = catAssets.filter((a) => a.status === 'BROKEN' || a.status === 'MAINTENANCE').length;
      return { ...cat, total: catAssets.length, totalValue, inUse, inStock, issueCount };
    });
  }, [isApiSession, apiCategories, categories, assets]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim() || !form.prefix.trim()) {
      toast.error('Vui lòng nhập đầy đủ mã, tên danh mục và tiền tố.');
      return;
    }

    const payload = {
      ...form,
      code: form.code.trim().toUpperCase(),
      prefix: form.prefix.trim().toUpperCase(),
      depreciationYears: Number(form.depreciationYears) || 5,
      status: 'ACTIVE',
    };

    if (isApiSession) {
      setSubmitting(true);
      try {
        const res = await createCategoryApi(payload);
        toast.success(res.message || `Đã thêm danh mục ${form.name}.`);
        setModalOpen(false);
        setForm({ code: '', name: '', prefix: '', depreciationYears: 5, description: '' });
        await loadApiCategories();
      } catch (err) {
        toast.error(err?.message || 'Không thể thêm danh mục.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    createCategory(payload, currentUser);
    toast.success(`Đã thêm danh mục ${form.name}.`);
    setModalOpen(false);
    setForm({ code: '', name: '', prefix: '', depreciationYears: 5, description: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Danh mục Thiết bị An ninh"
        description="Thống kê số lượng, tổng giá trị và tình trạng thiết bị theo từng danh mục quản lý."
        actions={
          <>
            {isApiSession && (
              <button
                type="button"
                onClick={() => loadApiCategories(true)}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Tải lại
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm danh mục nhanh
            </button>
          </>
        }
      />

      {isApiSession && loading && categoryStats.length === 0 ? (
        <LoadingState message="Đang tải danh mục thiết bị..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {categoryStats.map((cat) => (
            <div
              key={cat.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between hover:border-blue-300 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                      <FolderTree className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{cat.name}</h3>
                      <div className="text-xs font-mono text-slate-500">
                        {cat.code} • Tiền tố: {cat.prefix}
                      </div>
                    </div>
                  </div>
                  <Badge tone={cat.status === 'ACTIVE' ? 'emerald' : 'slate'}>
                    {cat.total} thiết bị
                  </Badge>
                </div>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">{cat.description || '—'}</p>

                <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                  <div>
                    <div className="text-[11px] text-slate-500">Đang dùng</div>
                    <div className="text-sm font-bold text-blue-700">{cat.inUse}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Trong kho</div>
                    <div className="text-sm font-bold text-emerald-700">{cat.inStock}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Bảo trì/Hỏng</div>
                    <div className="text-sm font-bold text-amber-600">{cat.issueCount}</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-400">Tổng giá trị</div>
                  <div className="text-sm font-bold text-slate-900">{formatCurrencyVND(cat.totalValue)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/manager/assets?category=${cat.id}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Xem thiết bị
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Thêm danh mục thiết bị"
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
              form="mgr-cat-form"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Lưu danh mục
            </button>
          </>
        }
      >
        <form id="mgr-cat-form" onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã danh mục" required>
            <input
              type="text"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="VD: DM-DRONE"
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Tiền tố mã tài sản" required>
            <input
              type="text"
              value={form.prefix}
              onChange={(e) => setForm({ ...form, prefix: e.target.value })}
              placeholder="VD: DRN"
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Tên danh mục" required className="sm:col-span-2">
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
          <FormField label="Mô tả" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClassName()}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}

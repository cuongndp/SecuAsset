import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { uploadAttachmentApi } from '../../services/attachmentService';
import { Modal } from '../common/Modal';
import { FormField } from './FormField';
import { SearchableSelect } from './SearchableSelect';
import { inputClassName } from './formStyles';
import { getTodayISO } from '../../utils/formatters';
import { getAssetImageByCategory } from '../../assets/images/assetImages';

function buildInitialForm(initialAsset) {
  if (initialAsset) {
    const rawImg = initialAsset.imageUrl || initialAsset.image || '';
    const customImg = rawImg && !rawImg.startsWith('data:') ? rawImg : '';
    return {
      code: initialAsset.code || '',
      name: initialAsset.name || '',
      categoryId: initialAsset.categoryId ? String(initialAsset.categoryId) : '',
      brand: initialAsset.brand || '',
      model: initialAsset.model || '',
      serialNumber: initialAsset.serialNumber || '',
      purchaseDate: initialAsset.purchaseDate || getTodayISO(),
      value: String(initialAsset.value ?? ''),
      warrantyExpiry: initialAsset.warrantyExpiry || '',
      locationId: initialAsset.locationId ? String(initialAsset.locationId) : '',
      status: initialAsset.status || 'IN_STOCK',
      description: initialAsset.description || '',
      image: customImg,
    };
  }
  return {
    code: `SEC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    name: '',
    categoryId: '',
    brand: '',
    model: '',
    serialNumber: '',
    purchaseDate: getTodayISO(),
    value: '',
    warrantyExpiry: '',
    locationId: '',
    status: 'IN_STOCK',
    description: '',
    image: '',
  };
}

export function AssetFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialAsset = null,
  categories = [],
  locations = [],
  existingCodes = [],
  modeTitle,
}) {
  const { isApiSession } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState(() => buildInitialForm(initialAsset));
  const [errors, setErrors] = useState({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === String(form.categoryId)),
    [categories, form.categoryId]
  );

  const previewImage = useMemo(
    () => form.image || getAssetImageByCategory(selectedCategory?.code || form.categoryId, selectedCategory?.name || ''),
    [form.image, form.categoryId, selectedCategory]
  );

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isApiSession) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          handleChange('image', reader.result);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    setUploadingImage(true);
    try {
      const uploaded = await uploadAttachmentApi(file, {
        assetId: initialAsset?.id ?? null,
      });
      handleChange('image', uploaded.fileUrl);
      toast.success('Đã tải ảnh thiết bị lên máy chủ.');
    } catch (err) {
      toast.error(err?.message || 'Không thể tải ảnh thiết bị lên máy chủ.');
    } finally {
      setUploadingImage(false);
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.code.trim()) nextErrors.code = 'Vui lòng nhập mã tài sản.';
    if (
      !initialAsset &&
      existingCodes.some((c) => c.toLowerCase() === form.code.trim().toLowerCase())
    ) {
      nextErrors.code = 'Mã tài sản đã tồn tại.';
    }
    if (!form.name.trim()) nextErrors.name = 'Vui lòng nhập tên thiết bị.';
    if (!form.categoryId) nextErrors.categoryId = 'Vui lòng chọn danh mục.';
    if (!form.brand.trim()) nextErrors.brand = 'Vui lòng nhập thương hiệu.';
    if (!form.serialNumber.trim()) nextErrors.serialNumber = 'Vui lòng nhập Serial Number.';
    if (!form.locationId) nextErrors.locationId = 'Vui lòng chọn vị trí.';
    if (form.value === '' || Number(form.value) <= 0) {
      nextErrors.value = 'Giá trị tài sản phải lớn hơn 0.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate() || uploadingImage || submitting) return;

    setSubmitting(true);
    try {
      await onSubmit({
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        brand: form.brand.trim(),
        model: form.model.trim(),
        serialNumber: form.serialNumber.trim(),
        value: Number(form.value),
        imageUrl: form.image || null,
        image: previewImage,
      });
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Không thể lưu thông tin tài sản.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modeTitle || (initialAsset ? `Cập nhật tài sản ${initialAsset.code}` : 'Thêm / Tiếp nhận tài sản mới')}
      subtitle="Nhập đầy đủ thông số kỹ thuật, mã định danh và vị trí lưu trữ thiết bị an ninh."
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            form="asset-form-modal"
            disabled={uploadingImage || submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {initialAsset ? 'Lưu cập nhật' : 'Lưu tài sản'}
          </button>
        </>
      }
    >
      <form id="asset-form-modal" onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center p-3.5 rounded-sm bg-slate-50 border border-slate-200">
          <img
            src={previewImage}
            alt="Xem trước thiết bị"
            className="w-full h-28 object-cover rounded border border-slate-200 bg-white"
          />
          <div className="md:col-span-2 space-y-2">
            <div className="text-xs font-semibold text-slate-700">Hình ảnh thiết bị</div>
            <p className="text-xs text-slate-500">
              Chọn ảnh thiết bị thực tế (tối đa 5MB) hoặc dùng ảnh mặc định theo danh mục.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-sm hover:bg-slate-100 cursor-pointer">
                {uploadingImage && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />}
                {uploadingImage ? 'Đang tải lên...' : 'Tải ảnh thiết bị'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>
              {form.image && (
                <button
                  type="button"
                  onClick={() => handleChange('image', '')}
                  className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-red-600 cursor-pointer"
                >
                  Dùng ảnh mặc định
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Mã tài sản" required error={errors.code}>
            <input
              type="text"
              value={form.code}
              onChange={(e) => handleChange('code', e.target.value)}
              placeholder="CAM-2026-015"
              className={inputClassName(Boolean(errors.code))}
            />
          </FormField>

          <FormField label="Tên tài sản" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Camera IP Dome 4MP"
              className={inputClassName(Boolean(errors.name))}
            />
          </FormField>

          <FormField label="Danh mục thiết bị" required error={errors.categoryId}>
            <SearchableSelect
              value={form.categoryId}
              onChange={(val) => handleChange('categoryId', val)}
              hasError={Boolean(errors.categoryId)}
              placeholder="Chọn hoặc nhập mã / tên danh mục..."
              emptyMessage="Chưa có danh mục thiết bị"
              options={categories.map((c) => ({
                value: c.id,
                label: c.code ? `${c.code} — ${c.name}` : c.name,
                keywords: `${c.code || ''} ${c.name || ''}`,
              }))}
            />
          </FormField>

          <FormField label="Vị trí lưu trữ / lắp đặt" required error={errors.locationId}>
            <SearchableSelect
              value={form.locationId}
              onChange={(val) => handleChange('locationId', val)}
              hasError={Boolean(errors.locationId)}
              placeholder="Chọn hoặc nhập mã / tên vị trí..."
              emptyMessage="Chưa có vị trí lưu trữ"
              options={locations.map((l) => ({
                value: l.id,
                label: l.code ? `${l.code} — ${l.name}` : l.name,
                sublabel: [l.areaType, l.building, l.floor, l.room].filter(Boolean).join(' • '),
                keywords: `${l.code || ''} ${l.name || ''} ${l.areaType || ''} ${l.room || ''}`,
              }))}
            />
          </FormField>

          <FormField label="Thương hiệu" required error={errors.brand}>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => handleChange('brand', e.target.value)}
              placeholder="Hikvision, Axis..."
              className={inputClassName(Boolean(errors.brand))}
            />
          </FormField>

          <FormField label="Model">
            <input
              type="text"
              value={form.model}
              onChange={(e) => handleChange('model', e.target.value)}
              placeholder="DS-2CD2143G2-I"
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Serial Number" required error={errors.serialNumber}>
            <input
              type="text"
              value={form.serialNumber}
              onChange={(e) => handleChange('serialNumber', e.target.value)}
              placeholder="SN-88291042"
              className={inputClassName(Boolean(errors.serialNumber))}
            />
          </FormField>

          <FormField label="Giá trị tài sản (VND)" required error={errors.value}>
            <input
              type="number"
              min="0"
              step="10000"
              value={form.value}
              onChange={(e) => handleChange('value', e.target.value)}
              placeholder="0"
              className={inputClassName(Boolean(errors.value))}
            />
          </FormField>

          <FormField label="Ngày mua / tiếp nhận">
            <input
              type="date"
              value={form.purchaseDate}
              onChange={(e) => handleChange('purchaseDate', e.target.value)}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Thời hạn bảo hành">
            <input
              type="date"
              value={form.warrantyExpiry}
              onChange={(e) => handleChange('warrantyExpiry', e.target.value)}
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Tình trạng hiện tại" className="sm:col-span-2">
            <select
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className={inputClassName()}
            >
              <option value="IN_STOCK">Trong kho (Sẵn sàng cấp phát)</option>
              <option value="IN_USE">Đang sử dụng</option>
              <option value="MAINTENANCE">Đang bảo trì</option>
              <option value="BROKEN">Bị hỏng</option>
              <option value="DISPOSED">Đã thanh lý</option>
            </select>
          </FormField>
        </div>

        <FormField label="Mô tả & Ghi chú kỹ thuật">
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Ghi chú cấu hình, phụ kiện đi kèm hoặc khu vực lắp đặt chi tiết..."
            className={inputClassName()}
          />
        </FormField>
      </form>
    </Modal>
  );
}

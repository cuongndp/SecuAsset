import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, QrCode, Send, Upload } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { getEmployeeAssetsApi } from '../../services/employeeService';
import { uploadAttachmentApi } from '../../services/attachmentService';
import { createRepairRequestApi } from '../../services/repairRequestService';
import { PageHeader } from '../../components/common/PageHeader';
import { QrScannerModal } from '../../components/common/QrScannerModal';
import { FormField } from '../../components/forms/FormField';
import { SearchableSelect } from '../../components/forms/SearchableSelect';
import { inputClassName } from '../../components/forms/formStyles';
import { LoadingState } from '../../components/common/LoadingState';

const ISSUE_TYPES = [
  'Mất tín hiệu / Không lên nguồn',
  'Hình ảnh mờ / Lỗi cảm biến',
  'Lỗi kết nối mạng PoE',
  'Lỗi nguồn / Ắc quy dự phòng',
  'Hư hỏng vật lý / Vỡ vỏ',
  'Sự cố khác',
];

export default function EmployeeReportDamage() {
  const { currentUser, isApiSession } = useAuth();
  const { assets, createRepairRequest } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [apiAssets, setApiAssets] = useState([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  const loadMyAssets = useCallback(async () => {
    if (!isApiSession) return;
    setLoadingAssets(true);
    try {
      const list = await getEmployeeAssetsApi();
      setApiAssets(list);
    } catch (err) {
      toast.error(err.message || 'Không thể tải danh sách thiết bị được cấp phát.');
    } finally {
      setLoadingAssets(false);
    }
  }, [isApiSession, toast]);

  useEffect(() => {
    if (!isApiSession) return undefined;
    const timer = setTimeout(() => {
      loadMyAssets();
    }, 0);
    return () => clearTimeout(timer);
  }, [isApiSession, loadMyAssets]);

  const myAssets = useMemo(
    () => (isApiSession ? apiAssets : assets.filter((a) => a.assignedUserId === currentUser?.id)),
    [isApiSession, apiAssets, assets, currentUser]
  );

  const initialAssetParam = searchParams.get('assetId') || '';
  const [assetId, setAssetId] = useState(initialAssetParam);
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [priority, setPriority] = useState('HIGH');
  const [description, setDescription] = useState('');
  const [imageName, setImageName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [qrScanOpen, setQrScanOpen] = useState(false);

  const effectiveAssetId = useMemo(() => {
    if (assetId && myAssets.some((a) => String(a.id) === String(assetId))) return String(assetId);
    return '';
  }, [assetId, myAssets]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Ảnh đính kèm vượt quá giới hạn tối đa 5 MB.');
      return;
    }
    setError('');
    setSelectedFile(file);
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!effectiveAssetId) {
      setError('Vui lòng chọn thiết bị gặp sự cố.');
      return;
    }
    if (!description.trim()) {
      setError('Vui lòng mô tả chi tiết tình trạng hư hỏng.');
      return;
    }

    if (isApiSession) {
      setSubmitting(true);
      try {
        let imageUrl = null;
        if (selectedFile) {
          const uploaded = await uploadAttachmentApi(selectedFile, {
            assetId: Number(effectiveAssetId),
          });
          imageUrl = uploaded?.fileUrl || null;
        }
        await createRepairRequestApi({
          assetId: Number(effectiveAssetId),
          requestType: 'DAMAGE',
          issueType,
          priority,
          description: description.trim(),
          imageUrl,
        });
        toast.success('Đã gửi phiếu báo hỏng thiết bị thành công.');
        navigate('/employee/my-requests');
      } catch (err) {
        setError(err.message || 'Không thể gửi phiếu báo hỏng.');
        toast.error(err.message || 'Không thể gửi phiếu báo hỏng.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    createRepairRequest(
      {
        assetId: effectiveAssetId,
        requestType: 'DAMAGE',
        issueType,
        priority,
        description: description.trim(),
        imageName: imageName || 'anh-minh-hoa-su-co.jpg',
      },
      currentUser
    );
    toast.success('Đã gửi phiếu báo hỏng thiết bị thành công! Quản lý tài sản sẽ sớm tiếp nhận.');
    navigate('/employee/my-requests');
  };

  if (isApiSession && loadingAssets && apiAssets.length === 0) {
    return (
      <div className="space-y-6 max-w-3xl">
        <PageHeader title="Báo hỏng thiết bị an ninh" />
        <div className="bg-white rounded-sm border border-slate-200">
          <LoadingState message="Đang tải danh sách thiết bị được cấp phát..." />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="Báo hỏng thiết bị an ninh" />

      <div className="bg-white rounded-sm border border-slate-200 p-6">
        {error && (
          <div className="mb-4 p-3 rounded-sm bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <FormField label="Chọn thiết bị gặp sự cố" required>
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <SearchableSelect
                  value={effectiveAssetId}
                  onChange={(val) => setAssetId(val)}
                  placeholder="Nhập mã hoặc tên thiết bị được cấp..."
                  emptyMessage="Bạn chưa có thiết bị được cấp"
                  options={myAssets.map((a) => ({
                    value: a.id,
                    label: `${a.code} — ${a.name}`,
                    sublabel: [a.brand, a.model, a.serialNumber].filter(Boolean).join(' • '),
                    keywords: `${a.code} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''}`,
                  }))}
                />
              </div>
              <button
                type="button"
                onClick={() => setQrScanOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-[3px] shrink-0 cursor-pointer"
                title="Quét QR từ ảnh hoặc camera để chọn nhanh thiết bị"
              >
                <QrCode className="w-4 h-4 text-blue-700" />
                Quét QR
              </button>
            </div>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Loại sự cố" required>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className={inputClassName()}
              >
                {ISSUE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Mức độ ưu tiên" required>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={inputClassName()}
              >
                <option value="LOW">Thấp</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="HIGH">Cao</option>
                <option value="URGENT">Khẩn cấp (Ảnh hưởng an ninh)</option>
              </select>
            </FormField>
          </div>

          <FormField label="Mô tả chi tiết tình trạng hư hỏng" required>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả rõ hiện tượng, thời điểm phát hiện, đèn báo lỗi hoặc khu vực ảnh hưởng..."
              className={inputClassName()}
            />
          </FormField>

          <FormField label="Đính kèm hình ảnh hiện trường (tùy chọn)">
            <div className="p-4 rounded-sm border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    {imageName || (isApiSession ? 'Chưa chọn ảnh minh họa' : 'Chưa chọn ảnh (hoặc dùng ảnh mẫu hệ thống)')}
                  </div>
                  <div className="text-slate-500">Hỗ trợ PNG, JPG, WEBP, GIF tối đa 5MB</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3.5 py-2 rounded-sm bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                  Tải ảnh lên
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
                {!isApiSession && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageName('anh-hien-truong-mau.jpg');
                      setPreviewUrl('');
                    }}
                    className="px-3 py-2 rounded-sm bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 cursor-pointer"
                  >
                    Dùng ảnh mẫu
                  </button>
                )}
              </div>
            </div>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Xem trước ảnh sự cố"
                className="mt-3 h-36 rounded-sm border border-slate-200 object-cover"
              />
            )}
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/employee/my-assets')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-sm cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={submitting || myAssets.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-sm cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu báo hỏng'}
            </button>
          </div>
        </form>
      </div>

      <QrScannerModal
        isOpen={qrScanOpen}
        onClose={() => setQrScanOpen(false)}
        title="Quét QR chọn thiết bị báo hỏng"
        selectLabel="Chọn thiết bị này để báo hỏng"
        onSelectAsset={(scanned) => {
          const owned = myAssets.find((a) => String(a.id) === String(scanned.id));
          if (!owned) {
            toast.error(`Thiết bị ${scanned.code} không thuộc danh sách đang bàn giao cho bạn.`);
            return;
          }
          setAssetId(String(owned.id));
          setError('');
          toast.success(`Đã chọn thiết bị ${owned.code} — ${owned.name}.`);
        }}
      />
    </div>
  );
}

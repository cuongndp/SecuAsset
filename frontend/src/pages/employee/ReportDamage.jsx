import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Send, Upload } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/common/PageHeader';
import { FormField } from '../../components/forms/FormField';
import { inputClassName } from '../../components/forms/formStyles';

const ISSUE_TYPES = [
  'Mất tín hiệu / Không lên nguồn',
  'Hình ảnh mờ / Lỗi cảm biến',
  'Lỗi kết nối mạng PoE',
  'Lỗi nguồn / Ắc quy dự phòng',
  'Hư hỏng vật lý / Vỡ vỏ',
  'Sự cố khác',
];

export default function EmployeeReportDamage() {
  const { currentUser } = useAuth();
  const { assets, createRepairRequest } = useData();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const myAssets = useMemo(
    () => assets.filter((a) => a.assignedUserId === currentUser?.id),
    [assets, currentUser]
  );

  const [assetId, setAssetId] = useState(
    searchParams.get('assetId') || myAssets[0]?.id || ''
  );
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [priority, setPriority] = useState('HIGH');
  const [description, setDescription] = useState('');
  const [imageName, setImageName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!assetId) {
      setError('Vui lòng chọn thiết bị gặp sự cố.');
      return;
    }
    if (!description.trim()) {
      setError('Vui lòng mô tả chi tiết tình trạng hư hỏng.');
      return;
    }

    createRepairRequest(
      {
        assetId,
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

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Báo hỏng Thiết bị An ninh"
        description="Gửi thông tin sự cố thiết bị đang sử dụng để Bộ phận Quản lý Tài sản kiểm tra và điều phối sửa chữa kịp thời."
      />

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <FormField label="Chọn thiết bị gặp sự cố" required>
            <select
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              className={inputClassName()}
            >
              {myAssets.length === 0 ? (
                <option value="">Bạn chưa có thiết bị được cấp</option>
              ) : (
                myAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))
              )}
            </select>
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
            <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-slate-800">
                    {imageName || 'Chưa chọn ảnh (hoặc dùng ảnh mẫu hệ thống)'}
                  </div>
                  <div className="text-slate-500">Hỗ trợ PNG, JPG tối đa 5MB</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                  Tải ảnh lên
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setImageName('anh-hien-truong-mau.jpg');
                    setPreviewUrl('');
                  }}
                  className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 cursor-pointer"
                >
                  Dùng ảnh mẫu
                </button>
              </div>
            </div>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Xem trước ảnh sự cố"
                className="mt-3 h-36 rounded-xl border border-slate-200 object-cover"
              />
            )}
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/employee/my-assets')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={myAssets.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-xl shadow-xs cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              <Send className="w-4 h-4" />
              Gửi yêu cầu báo hỏng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

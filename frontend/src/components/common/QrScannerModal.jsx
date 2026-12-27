import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  Search,
  Upload,
} from 'lucide-react';
import jsQR from 'jsqr';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { scanQrCodeApi } from '../../services/assetService';
import { ASSET_STATUS_META, formatDateVN } from '../../utils/formatters';
import { Badge } from './Badge';
import { Modal } from './Modal';

function decodeQrFromCanvas(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(imgData.data, imgData.width, imgData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data?.trim() || null;
}

function decodeQrFromImageFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const attempts = [1, 800 / Math.max(img.width, img.height), 480 / Math.max(img.width, img.height)];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        for (const scale of attempts) {
          const w = Math.max(120, Math.round(img.width * scale));
          const h = Math.max(120, Math.round(img.height * scale));
          canvas.width = w;
          canvas.height = h;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const decoded = decodeQrFromCanvas(canvas);
          if (decoded) {
            URL.revokeObjectURL(objectUrl);
            resolve({ decoded, previewUrl: canvas.toDataURL('image/png') });
            return;
          }
        }

        // Still return preview even if no QR detected
        canvas.width = Math.min(img.width, 640);
        canvas.height = Math.round((img.height * canvas.width) / img.width);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const preview = canvas.toDataURL('image/png');
        URL.revokeObjectURL(objectUrl);
        resolve({ decoded: null, previewUrl: preview });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh này.'));
    };
    img.src = objectUrl;
  });
}

export function QrScannerModal({
  isOpen,
  onClose,
  onSelectAsset,
  title = 'Quét & Tra cứu Mã QR Thiết bị',
  selectLabel = 'Chọn thiết bị này',
}) {
  const { currentUser, isApiSession } = useAuth();
  const { assets, categories, locations, users } = useData();
  const navigate = useNavigate();

  const [mode, setMode] = useState('image'); // 'image' | 'camera' | 'manual'
  const [manualCode, setManualCode] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [decodedText, setDecodedText] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);

  const stopMediaStreams = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    stopMediaStreams();
    setCameraActive(false);
  }, [stopMediaStreams]);

  const resetState = useCallback(() => {
    stopCamera();
    setMode('image');
    setManualCode('');
    setPreviewUrl('');
    setDecodedText('');
    setCameraError('');
    setScanning(false);
    setError('');
    setScanResult(null);
    setIsDragging(false);
  }, [stopCamera]);

  useEffect(() => {
    if (!isOpen) {
      stopMediaStreams();
    }
    return () => stopMediaStreams();
  }, [isOpen, stopMediaStreams]);

  const handleClose = () => {
    resetState();
    onClose?.();
  };

  const lookupOffline = useCallback(
    (rawCode) => {
      const trimmed = String(rawCode || '').trim();
      const upper = trimmed.toUpperCase();
      let extractedCode = upper;
      if (upper.startsWith('SECUAM|')) {
        const parts = trimmed.split('|');
        if (parts[1]) extractedCode = parts[1].trim().toUpperCase();
      }
      const found = assets.find(
        (a) =>
          String(a.qrValue || '').trim().toUpperCase() === upper ||
          String(a.code || '').trim().toUpperCase() === upper ||
          String(a.code || '').trim().toUpperCase() === extractedCode
      );
      if (!found) {
        throw new Error('Không tìm thấy thiết bị tương ứng với mã QR này.');
      }
      const cat = categories.find((c) => String(c.id) === String(found.categoryId));
      const loc = locations.find((l) => String(l.id) === String(found.locationId));
      const emp = users.find((u) => String(u.id) === String(found.assignedUserId));
      const isEmployee = currentUser?.role === 'EMPLOYEE';
      const canOpenDetail = !isEmployee || String(found.assignedUserId) === String(currentUser?.id);
      return {
        status: found.status === 'DISPOSED' ? 'DISPOSED' : 'VALID',
        message:
          found.status === 'DISPOSED'
            ? 'Thiết bị này đã ngừng sử dụng / thanh lý.'
            : canOpenDetail
              ? 'Đã nhận diện thiết bị hợp lệ.'
              : 'Thiết bị hợp lệ nhưng không được bàn giao cho bạn.',
        qrValue: found.qrValue || `SECUAM|${found.code}|${found.serialNumber || found.code}`,
        isActive: true,
        canOpenDetail,
        asset: {
          ...found,
          categoryName: cat?.name || found.categoryName || '—',
          locationName: loc?.name || found.locationName || '—',
          assignedUserName: emp?.fullName || found.assignedUserName || '',
        },
      };
    },
    [assets, categories, locations, users, currentUser]
  );

  const performLookup = useCallback(
    async (codeToLookup) => {
      const clean = String(codeToLookup || '').trim();
      if (!clean) {
        setError('Vui lòng chọn ảnh có mã QR, quét camera hoặc nhập mã.');
        return;
      }
      setDecodedText(clean);
      setScanning(true);
      setError('');
      setScanResult(null);
      try {
        const res = isApiSession ? await scanQrCodeApi(clean) : lookupOffline(clean);
        setScanResult(res);
      } catch (err) {
        setError(err?.message || 'Không tìm thấy thiết bị khớp với mã QR.');
      } finally {
        setScanning(false);
      }
    },
    [isApiSession, lookupOffline]
  );

  const handleImageFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Vui lòng chọn đúng định dạng tệp ảnh (PNG, JPG, JPEG, WebP).');
      return;
    }
    setError('');
    setScanResult(null);
    setDecodedText('');
    setScanning(true);
    try {
      const { decoded, previewUrl: imgPreview } = await decodeQrFromImageFile(file);
      setPreviewUrl(imgPreview);
      if (!decoded) {
        setScanning(false);
        setError('Không phát hiện mã QR rõ nét trong ảnh này. Hãy chọn ảnh rõ hơn hoặc nhập mã trực tiếp.');
        return;
      }
      await performLookup(decoded);
    } catch (err) {
      setScanning(false);
      setError(err?.message || 'Không thể giải mã ảnh QR.');
    }
  };

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      stopMediaStreams();
      return undefined;
    }

    let cancelled = false;
    const scanCanvas = document.createElement('canvas');
    const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

    const startCamera = async () => {
      setCameraError('');
      setCameraActive(false);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Trình duyệt không hỗ trợ mở camera (hoặc kết nối không phải HTTPS/localhost). Hãy dùng mục "Quét từ ảnh" hoặc "Nhập mã".');
        return;
      }

      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (video && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
            scanCanvas.width = video.videoWidth;
            scanCanvas.height = video.videoHeight;
            scanCtx.drawImage(video, 0, 0, scanCanvas.width, scanCanvas.height);
            const found = decodeQrFromCanvas(scanCanvas);
            if (found) {
              stopCamera();
              performLookup(found);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Không thể truy cập camera (máy tính không có webcam hoặc chưa cấp quyền). Bạn có thể chuyển sang tab "Quét từ ảnh" để tải ảnh QR lên.'
          );
        }
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopMediaStreams();
    };
  }, [isOpen, mode, stopMediaStreams, stopCamera, performLookup]);

  const handleOpenDetail = () => {
    const asset = scanResult?.asset;
    if (!asset) return;
    handleClose();
    if (currentUser?.role === 'EMPLOYEE') {
      navigate(`/employee/assets/${asset.id}`);
    } else {
      navigate(`/manager/assets/${asset.id}`);
    }
  };

  const handleChooseAsset = () => {
    if (!scanResult?.asset) return;
    onSelectAsset?.(scanResult.asset, scanResult);
    handleClose();
  };

  const statusMeta = scanResult?.asset
    ? ASSET_STATUS_META[scanResult.asset.status] || ASSET_STATUS_META.IN_STOCK
    : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      subtitle="Hỗ trợ quét từ tệp ảnh trên máy/điện thoại, quét qua camera hoặc nhập mã thiết bị."
      size="lg"
    >
      <div className="space-y-4">
        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-sm">
          <button
            type="button"
            onClick={() => {
              setMode('image');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
              mode === 'image'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ImageUp className="w-4 h-4" />
            Quét từ ảnh
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('camera');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
              mode === 'camera'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            Quét Camera
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('manual');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-sm transition-colors cursor-pointer ${
              mode === 'manual'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Keyboard className="w-4 h-4" />
            Nhập / Dán mã
          </button>
        </div>

        {/* Tab 1: Image Upload */}
        {mode === 'image' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleImageFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-sm p-5 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-blue-600 bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-blue-500 hover:bg-blue-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) handleImageFile(file);
                }}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="text-sm font-medium text-slate-800">
                  Chọn ảnh mã QR từ máy tính hoặc thư viện điện thoại
                </div>
                <p className="text-xs text-slate-500">
                  Bấm để duyệt tệp hoặc kéo thả ảnh (`.png`, `.jpg`, `.webp`) vào khung này
                </p>
              </div>
            </div>

            {previewUrl && (
              <div className="flex items-center gap-3 p-3 rounded-sm border border-slate-200 bg-white">
                <img
                  src={previewUrl}
                  alt="Ảnh QR đã chọn"
                  className="w-16 h-16 object-contain rounded border border-slate-200 bg-white shrink-0"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-semibold text-slate-700">Nội dung giải mã từ ảnh:</div>
                  <div className="mt-1 font-mono text-blue-700 break-all">
                    {decodedText || 'Chưa giải mã được chuỗi QR'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Camera */}
        {mode === 'camera' && (
          <div className="space-y-3">
            {cameraError ? (
              <div className="p-4 rounded-sm bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2.5">
                <div className="flex items-start gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode('image');
                    setCameraError('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 rounded-sm text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  <ImageUp className="w-3.5 h-3.5" />
                  Chuyển sang Quét từ ảnh
                </button>
              </div>
            ) : (
              <div className="relative rounded-sm overflow-hidden border border-slate-300 bg-slate-950 aspect-video max-h-64 flex items-center justify-center">
                <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
                {!cameraActive && !scanResult && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80 text-xs bg-slate-900/70">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Đang khởi động camera...
                  </div>
                )}
                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-44 h-44 border-2 border-blue-400/90 rounded-sm shadow-[0_0_0_9999px_rgba(15,23,42,0.35)]" />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Manual Input */}
        {mode === 'manual' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              performLookup(manualCode);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Nhập mã tài sản (VD: SEC-2026-008) hoặc dán chuỗi SECUAM|..."
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              autoFocus
            />
            <button
              type="submit"
              disabled={scanning}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
            >
              <Search className="w-4 h-4" />
              Tra cứu
            </button>
          </form>
        )}

        {/* Loading */}
        {scanning && (
          <div className="flex items-center justify-center gap-2 py-3 text-xs font-medium text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
            Đang giải mã và đối chiếu dữ liệu thiết bị...
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-3 rounded-sm bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Result Card */}
        {scanResult && scanResult.asset && (
          <div
            className={`rounded-sm border p-4 space-y-3 ${
              scanResult.status === 'REVOKED'
                ? 'bg-red-50/70 border-red-200'
                : scanResult.status === 'DISPOSED'
                  ? 'bg-amber-50/70 border-amber-200'
                  : 'bg-emerald-50/50 border-emerald-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 text-xs font-semibold">
                {scanResult.status === 'VALID' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      scanResult.status === 'REVOKED' ? 'text-red-600' : 'text-amber-600'
                    }`}
                  />
                )}
                <div>
                  <div
                    className={
                      scanResult.status === 'REVOKED'
                        ? 'text-red-800'
                        : scanResult.status === 'DISPOSED'
                          ? 'text-amber-800'
                          : 'text-emerald-800'
                    }
                  >
                    {scanResult.message}
                  </div>
                  {scanResult.status === 'REVOKED' && scanResult.revokeAt && (
                    <div className="text-[11px] font-normal text-red-700 mt-0.5">
                      Ngày thu hồi: {formatDateVN(scanResult.revokeAt)}
                    </div>
                  )}
                </div>
              </div>
              {statusMeta && <Badge tone={statusMeta.tone} dot>{statusMeta.label}</Badge>}
            </div>

            <div className="flex items-center gap-3 p-3 rounded-sm bg-white border border-slate-200">
              {scanResult.asset.image ? (
                <img
                  src={scanResult.asset.image}
                  alt={scanResult.asset.name}
                  className="w-14 h-14 object-cover rounded-sm border border-slate-200 shrink-0 bg-slate-50"
                />
              ) : (
                <div className="w-14 h-14 rounded-sm border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                  <QrCode className="w-6 h-6 text-slate-400" />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                <div className="font-mono font-bold text-blue-700">{scanResult.asset.code}</div>
                <div className="text-sm font-semibold text-slate-900 truncate">{scanResult.asset.name}</div>
                <div className="text-slate-500 truncate">
                  {scanResult.asset.categoryName} • Serial: {scanResult.asset.serialNumber || '—'}
                </div>
                <div className="text-slate-600 truncate">
                  Vị trí: {scanResult.asset.locationName || '—'}
                  {scanResult.asset.assignedUserName
                    ? ` • Đang giữ: ${scanResult.asset.assignedUserName}`
                    : ''}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {mode === 'camera' && (
                <button
                  type="button"
                  onClick={() => {
                    setScanResult(null);
                    setError('');
                    setMode('manual');
                    setTimeout(() => setMode('camera'), 0);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-sm cursor-pointer"
                >
                  Quét mã khác
                </button>
              )}

              {onSelectAsset && scanResult.status !== 'REVOKED' && (
                <button
                  type="button"
                  onClick={handleChooseAsset}
                  disabled={!scanResult.canOpenDetail && currentUser?.role === 'EMPLOYEE'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selectLabel}
                </button>
              )}

              {!onSelectAsset && scanResult.canOpenDetail && scanResult.status !== 'REVOKED' && (
                <button
                  type="button"
                  onClick={handleOpenDetail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Mở hồ sơ chi tiết
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

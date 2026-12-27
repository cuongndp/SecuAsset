import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import QRCode from 'qrcode';

export function QRCodeDisplay({ value, size = 128, label, allowDownload = true }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(String(value || 'SECUAM'), {
      width: Math.max(256, size * 2),
      margin: 2,
      color: {
        dark: '#0b1f3a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const padding = 24;
      const qrSize = Math.max(260, img.width);
      const labelHeight = label ? 36 : 0;
      const canvas = document.createElement('canvas');
      canvas.width = qrSize + padding * 2;
      canvas.height = qrSize + padding * 2 + labelHeight;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, padding, padding, qrSize, qrSize);
      if (label) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(label), canvas.width / 2, qrSize + padding + 24);
      }
      const link = document.createElement('a');
      link.download = `QR-${String(label || 'SecuAM').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = dataUrl;
  };

  return (
    <div className="inline-flex flex-col items-center">
      <div className="inline-flex flex-col items-center p-3 bg-white border border-slate-200 rounded-sm">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR Code ${value}`}
            style={{ width: size, height: size }}
            className="rounded"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="bg-slate-100 rounded flex items-center justify-center text-xs text-slate-400"
          >
            QR
          </div>
        )}
        {label && <span className="mt-2 text-xs font-mono font-semibold text-slate-700">{label}</span>}
      </div>

      {allowDownload && dataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-sm cursor-pointer no-print"
        >
          <Download className="w-3.5 h-3.5 text-slate-500" />
          Tải ảnh QR
        </button>
      )}
    </div>
  );
}

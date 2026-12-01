import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QRCodeDisplay({ value, size = 128, label }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(String(value || 'SECUAM'), {
      width: size * 2,
      margin: 1,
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

  return (
    <div className="inline-flex flex-col items-center p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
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
  );
}

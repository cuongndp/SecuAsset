// Inline SVG data URI illustrations for security equipment categories so images always load offline cleanly
const createEquipmentIllustration = (bgStart, bgEnd, label, badge, iconSvg) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgStart}"/>
        <stop offset="100%" stop-color="${bgEnd}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="200" rx="16" fill="url(#g)"/>
    <circle cx="270" cy="36" r="46" fill="rgba(255,255,255,0.08)"/>
    <circle cx="46" cy="172" r="56" fill="rgba(255,255,255,0.06)"/>
    <g transform="translate(116,42)" stroke="#e2e8f0" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${iconSvg}
    </g>
    <rect x="18" y="16" width="96" height="24" rx="12" fill="rgba(255,255,255,0.16)"/>
    <text x="66" y="32" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#f8fafc">${badge}</text>
    <text x="160" y="166" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#f8fafc">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export const ASSET_ILLUSTRATIONS = {
  CAMERA: createEquipmentIllustration(
    '#0b1f3a',
    '#1d4ed8',
    'Camera Giám Sát IP / PTZ',
    'CCTV / AI',
    '<rect x="8" y="22" width="52" height="36" rx="8" fill="rgba(255,255,255,0.12)"/><circle cx="34" cy="40" r="10"/><circle cx="34" cy="40" r="4" fill="#60a5fa"/><path d="M60 32l18-10v36L60 48z" fill="rgba(255,255,255,0.12)"/>'
  ),
  FIRE: createEquipmentIllustration(
    '#7c2d12',
    '#dc2626',
    'Cảm Biến & Báo Cháy',
    'FIRE SAFE',
    '<circle cx="44" cy="42" r="28" fill="rgba(255,255,255,0.1)"/><path d="M44 20c8 10 14 16 14 25a14 14 0 1 1-28 0c0-6 3-11 7-15 1 5 4 7 7 7 0-6 0-11 0-17z" fill="rgba(254,202,202,0.35)"/>'
  ),
  ACCESS: createEquipmentIllustration(
    '#0f172a',
    '#0369a1',
    'Kiểm Soát Ra Vào & Thẻ Từ',
    'ACCESS CTRL',
    '<rect x="18" y="12" width="52" height="64" rx="8" fill="rgba(255,255,255,0.12)"/><circle cx="44" cy="34" r="9"/><path d="M30 58c3-7 25-7 28 0"/><rect x="34" y="64" width="20" height="4" rx="2" fill="#38bdf8"/>'
  ),
  SERVER: createEquipmentIllustration(
    '#1e1b4b',
    '#2563eb',
    'Đầu Ghi NVR & Server Lưu Trữ',
    'NVR / SOC',
    '<rect x="10" y="14" width="68" height="22" rx="4" fill="rgba(255,255,255,0.12)"/><rect x="10" y="44" width="68" height="22" rx="4" fill="rgba(255,255,255,0.12)"/><circle cx="22" cy="25" r="3" fill="#4ade80"/><circle cx="22" cy="55" r="3" fill="#4ade80"/><line x1="36" y1="25" x2="66" y2="25"/><line x1="36" y1="55" x2="66" y2="55"/>'
  ),
  SENSOR: createEquipmentIllustration(
    '#064e3b',
    '#0284c7',
    'Cảm Biến Chống Đột Nhập',
    'INTRUSION',
    '<path d="M44 14l28 12v20c0 18-12 28-28 34C28 74 16 64 16 46V26l28-12z" fill="rgba(255,255,255,0.12)"/><path d="M33 44l8 8 16-16"/>'
  ),
  NETWORK: createEquipmentIllustration(
    '#0f172a',
    '#1e40af',
    'Thiết Bị Mạng & Nguồn UPS',
    'NET / UPS',
    '<rect x="12" y="24" width="64" height="32" rx="6" fill="rgba(255,255,255,0.12)"/><path d="M46 12L34 40h12l-4 28 16-32H46l4-24z" fill="rgba(147,197,253,0.45)"/>'
  ),
};

export function getAssetImageByCategory(categoryIdOrCode, categoryName = '') {
  const code = String(categoryIdOrCode || '').toUpperCase();
  const name = String(categoryName || '').toLowerCase();

  if (code === 'CAT-CAM' || code.includes('CAM') || name.includes('camera') || name.includes('cctv')) {
    return ASSET_ILLUSTRATIONS.CAMERA;
  }
  if (code === 'CAT-FIRE' || code.includes('FIRE') || name.includes('cháy') || name.includes('báo cháy')) {
    return ASSET_ILLUSTRATIONS.FIRE;
  }
  if (code === 'CAT-ACS' || code.includes('ACS') || name.includes('kiểm soát') || name.includes('thẻ từ')) {
    return ASSET_ILLUSTRATIONS.ACCESS;
  }
  if (code === 'CAT-NVR' || code.includes('NVR') || name.includes('đầu ghi') || name.includes('server')) {
    return ASSET_ILLUSTRATIONS.SERVER;
  }
  if (code === 'CAT-INT' || code.includes('INT') || name.includes('cảm biến') || name.includes('đột nhập')) {
    return ASSET_ILLUSTRATIONS.SENSOR;
  }
  return ASSET_ILLUSTRATIONS.NETWORK;
}

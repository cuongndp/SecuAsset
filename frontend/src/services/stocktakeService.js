import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/stocktakes';

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function mapStocktakeItem(item) {
  return {
    stocktakeItemId: item.stocktakeItemId,
    assetId: item.assetId,
    assetCode: item.assetCode || '',
    assetName: item.assetName || '',
    expectedLocationId: item.expectedLocationId ?? '',
    expectedLocationName: item.expectedLocationName || '',
    actualLocationId: item.actualLocationId ?? '',
    actualLocationName: item.actualLocationName || '',
    expectedStatus: item.expectedStatusCode || 'IN_STOCK',
    actualStatus: item.actualStatusCode || 'IN_STOCK',
    result: item.result || 'MATCH',
    note: item.note || '',
  };
}

export function mapStocktake(s) {
  return {
    id: s.stocktakeId,
    stocktakeId: s.stocktakeId,
    code: s.stocktakeCode,
    title: s.title || '',
    auditorId: s.auditorId,
    auditor: s.auditorName || 'Quản lý tài sản',
    createdDate: toDateInput(s.createdDate),
    status: s.status || 'IN_PROGRESS',
    completedAt: s.completedAt || null,
    items: (s.items || []).map(mapStocktakeItem),
  };
}

export async function getStocktakesApi() {
  const response = await authorizedFetch(API_BASE);
  const json = await parseApiJson(response, 'Không thể tải danh sách kỳ kiểm kê.');
  return (json.data || []).map(mapStocktake);
}

export async function createStocktakeApi(title) {
  const response = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: String(title || '').trim() }),
  });
  const json = await parseApiJson(response, 'Không thể khởi tạo kỳ kiểm kê mới.');
  return mapStocktake(json.data);
}

export async function updateStocktakeItemApi(stocktakeId, assetId, payload) {
  const response = await authorizedFetch(`${API_BASE}/${stocktakeId}/items/${assetId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actualLocationId: payload.actualLocationId ? Number(payload.actualLocationId) : null,
      actualStatusCode: payload.actualStatus || payload.actualStatusCode || 'IN_STOCK',
      note: payload.note?.trim() || null,
    }),
  });
  const json = await parseApiJson(response, 'Không thể cập nhật kết quả kiểm kê thiết bị.');
  return mapStocktakeItem(json.data);
}

export async function completeStocktakeApi(stocktakeId) {
  const response = await authorizedFetch(`${API_BASE}/${stocktakeId}/complete`, {
    method: 'POST',
  });
  const json = await parseApiJson(response, 'Không thể chốt kỳ kiểm kê.');
  return mapStocktake(json.data);
}

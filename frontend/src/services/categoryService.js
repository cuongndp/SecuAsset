import { authorizedFetch } from './authService';
import { cachedFetch, invalidateClientCacheByPrefix } from './clientCache';

const API_BASE = '/api/categories';

async function parseApiJson(response, fallbackMsg) {
  if (response.status === 403) {
    throw new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(fallbackMsg);
  }
  if (!response.ok || !data?.success) {
    if (data?.errors && typeof data.errors === 'object') {
      const firstErr = Object.values(data.errors).flat()[0];
      if (firstErr) throw new Error(String(firstErr));
    }
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
}

function mapCategory(c) {
  return {
    id: c.categoryId,
    categoryId: c.categoryId,
    code: c.code,
    name: c.name,
    prefix: c.prefix || 'AST',
    depreciationYears: c.depreciationYears ?? 5,
    description: c.description || '',
    status: c.status || 'ACTIVE',
    assetCount: c.assetCount ?? 0,
    totalValue: Number(c.totalValue ?? 0),
    inUseCount: c.inUseCount ?? 0,
    inStockCount: c.inStockCount ?? 0,
    issueCount: c.issueCount ?? 0,
  };
}

function buildSavePayload(payload) {
  return {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    prefix: payload.prefix.trim().toUpperCase(),
    depreciationYears: Number(payload.depreciationYears) || 5,
    description: payload.description?.trim() || null,
    status: payload.status || 'ACTIVE',
  };
}

export async function getCategoriesApi({ search = '', status = 'ALL', force = false } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (status && status !== 'ALL') params.set('status', status);

  const qs = params.toString();
  return cachedFetch(
    `categories:list:${qs || 'all'}`,
    async () => {
      const res = await authorizedFetch(qs ? `${API_BASE}?${qs}` : API_BASE);
      const json = await parseApiJson(res, 'Không thể tải danh sách danh mục.');
      return (json.data || []).map(mapCategory);
    },
    { force }
  );
}

export async function getCategoryByIdApi(id, { force = false } = {}) {
  return cachedFetch(
    `categories:id:${id}`,
    async () => {
      const res = await authorizedFetch(`${API_BASE}/${id}`);
      const json = await parseApiJson(res, 'Không thể tải chi tiết danh mục.');
      return mapCategory(json.data);
    },
    { force }
  );
}

export async function createCategoryApi(payload) {
  const res = await authorizedFetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSavePayload(payload)),
  });
  const json = await parseApiJson(res, 'Không thể thêm danh mục mới.');
  invalidateClientCacheByPrefix('categories:');
  return { item: mapCategory(json.data), message: json.message };
}

export async function updateCategoryApi(id, payload) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildSavePayload(payload)),
  });
  const json = await parseApiJson(res, 'Không thể cập nhật danh mục.');
  invalidateClientCacheByPrefix('categories:');
  return { item: mapCategory(json.data), message: json.message };
}

export async function deleteCategoryApi(id) {
  const res = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(res, 'Không thể xóa danh mục.');
  invalidateClientCacheByPrefix('categories:');
  return json.message;
}

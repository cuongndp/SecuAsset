import { authorizedFetch } from './authService';
import { parseApiJson } from './auditLogService';

const API_BASE = '/api/attachments';

export async function uploadAttachmentApi(file, { assetId = null, repairRequestId = null } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  if (assetId != null) formData.append('assetId', String(assetId));
  if (repairRequestId != null) formData.append('repairRequestId', String(repairRequestId));

  const response = await authorizedFetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
  });
  const json = await parseApiJson(response, 'Không thể tải tệp lên máy chủ.');
  return json.data;
}

export async function deleteAttachmentApi(id) {
  const response = await authorizedFetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
  });
  const json = await parseApiJson(response, 'Không thể xóa tệp đính kèm.');
  return json.data;
}

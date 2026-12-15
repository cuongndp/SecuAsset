using backend.Dtos.Attachments;
using backend.Dtos.Common;
using Microsoft.AspNetCore.Http;

namespace backend.Services.Attachments;

public interface IAttachmentService
{
    Task<ApiResponse<AttachmentDto>> UploadAsync(
        IFormFile? file,
        int? assetId,
        int? repairRequestId,
        CancellationToken ct = default);

    Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default);
}

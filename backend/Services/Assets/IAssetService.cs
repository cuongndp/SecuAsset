using backend.Dtos.Assets;
using backend.Dtos.Common;

namespace backend.Services.Assets;

public interface IAssetService
{
    Task<ApiResponse<List<AssetDto>>> GetAllAsync(AssetQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<AssetDetailDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<AssetDetailDto>> CreateAsync(SaveAssetRequest request, CancellationToken ct = default);
    Task<ApiResponse<AssetDetailDto>> UpdateAsync(int id, SaveAssetRequest request, CancellationToken ct = default);
    Task<ApiResponse<AssetDetailDto>> DisposeAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<AssetQrDto>> GetQrCodeAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<AssetQrDto>> RegenerateQrCodeAsync(int id, RegenerateQrRequest request, CancellationToken ct = default);
    Task<ApiResponse<QrScanResultDto>> ScanQrCodeAsync(string code, CancellationToken ct = default);
}

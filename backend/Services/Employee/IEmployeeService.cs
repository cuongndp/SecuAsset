using backend.Dtos.Assets;
using backend.Dtos.Common;
using backend.Dtos.Employee;

namespace backend.Services.Employee;

public interface IEmployeeService
{
    Task<ApiResponse<EmployeeDashboardDto>> GetDashboardAsync(CancellationToken ct = default);
    Task<ApiResponse<List<AssetDto>>> GetMyAssetsAsync(EmployeeAssetQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<AssetDetailDto>> GetMyAssetByIdAsync(int assetId, CancellationToken ct = default);
    Task<ApiResponse<AssetDto>> ConfirmHandoverAsync(int assetId, CancellationToken ct = default);
    Task<ApiResponse<AssetDto>> RequestReturnAsync(int assetId, RequestAssetReturnDto request, CancellationToken ct = default);
}

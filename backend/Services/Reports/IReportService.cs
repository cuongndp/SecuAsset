using backend.Dtos.Common;
using backend.Dtos.Reports;

namespace backend.Services.Reports;

public interface IReportService
{
    Task<ApiResponse<AssetReportDto>> GetAssetReportAsync(AssetReportQueryParams query, CancellationToken ct = default);
}

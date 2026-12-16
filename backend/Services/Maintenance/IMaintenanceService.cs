using backend.Dtos.Common;
using backend.Dtos.Maintenance;

namespace backend.Services.Maintenance;

public interface IMaintenanceService
{
    Task<ApiResponse<List<MaintenanceDto>>> GetAllAsync(MaintenanceQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<MaintenanceDto>> CreateAsync(SaveMaintenanceRequest request, CancellationToken ct = default);
    Task<ApiResponse<MaintenanceDto>> UpdateAsync(int id, UpdateMaintenanceRequest request, CancellationToken ct = default);
}

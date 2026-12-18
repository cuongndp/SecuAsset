using backend.Dtos.Common;
using backend.Dtos.Dashboard;

namespace backend.Services.Dashboard;

public interface IManagerDashboardService
{
    Task<ApiResponse<ManagerDashboardDto>> GetAsync(CancellationToken ct = default);
}

using backend.Dtos.Common;
using backend.Dtos.Dashboard;

namespace backend.Services.Dashboard;

public interface IAdminDashboardService
{
    Task<ApiResponse<AdminDashboardDto>> GetAsync(CancellationToken ct = default);
}

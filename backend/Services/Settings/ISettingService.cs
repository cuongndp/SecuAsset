using backend.Dtos.Common;
using backend.Dtos.Settings;

namespace backend.Services.Settings;

public interface ISettingService
{
    Task<ApiResponse<SystemSettingsDto>> GetAsync(CancellationToken ct = default);
    Task<ApiResponse<SystemSettingsDto>> UpdateAsync(UpdateSystemSettingsRequest request, CancellationToken ct = default);
}

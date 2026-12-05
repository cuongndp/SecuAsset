using backend.Dtos.Common;
using backend.Dtos.Locations;

namespace backend.Services.Locations;

public interface ILocationService
{
    Task<ApiResponse<List<LocationDto>>> GetAllAsync(LocationQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<LocationDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<LocationDto>> CreateAsync(SaveLocationRequest request, CancellationToken ct = default);
    Task<ApiResponse<LocationDto>> UpdateAsync(int id, SaveLocationRequest request, CancellationToken ct = default);
    Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default);
}

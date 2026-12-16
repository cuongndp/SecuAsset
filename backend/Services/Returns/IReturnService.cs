using backend.Dtos.Common;
using backend.Dtos.Returns;

namespace backend.Services.Returns;

public interface IReturnService
{
    Task<ApiResponse<List<ReturnDto>>> GetAllAsync(string? search = null, CancellationToken ct = default);
    Task<ApiResponse<ReturnDto>> CreateAsync(CreateReturnRequest request, CancellationToken ct = default);
}

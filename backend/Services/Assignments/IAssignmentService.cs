using backend.Dtos.Assignments;
using backend.Dtos.Common;

namespace backend.Services.Assignments;

public interface IAssignmentService
{
    Task<ApiResponse<List<AssignmentDto>>> GetAllAsync(string? search = null, CancellationToken ct = default);
    Task<ApiResponse<AssignmentDto>> CreateAsync(CreateAssignmentRequest request, CancellationToken ct = default);
}

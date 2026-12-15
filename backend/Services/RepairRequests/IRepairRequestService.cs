using backend.Dtos.Common;
using backend.Dtos.RepairRequests;

namespace backend.Services.RepairRequests;

public interface IRepairRequestService
{
    Task<ApiResponse<List<RepairRequestDto>>> GetAllAsync(RepairRequestQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<RepairRequestDto>> CreateAsync(CreateRepairRequestDto request, CancellationToken ct = default);
    Task<ApiResponse<RepairRequestDto>> UpdateStatusAsync(int id, UpdateRepairRequestStatusDto request, CancellationToken ct = default);
}

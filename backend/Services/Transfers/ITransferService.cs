using backend.Dtos.Common;
using backend.Dtos.Transfers;

namespace backend.Services.Transfers;

public interface ITransferService
{
    Task<ApiResponse<List<TransferDto>>> GetAllAsync(string? search = null, CancellationToken ct = default);
    Task<ApiResponse<TransferDto>> CreateAsync(CreateTransferRequest request, CancellationToken ct = default);
}

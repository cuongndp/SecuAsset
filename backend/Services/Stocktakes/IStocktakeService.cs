using backend.Dtos.Common;
using backend.Dtos.Stocktakes;

namespace backend.Services.Stocktakes;

public interface IStocktakeService
{
    Task<ApiResponse<List<StocktakeDto>>> GetAllAsync(CancellationToken ct = default);
    Task<ApiResponse<StocktakeDto>> CreateAsync(CreateStocktakeRequest request, CancellationToken ct = default);
    Task<ApiResponse<StocktakeItemDto>> UpdateItemAsync(
        int stocktakeId,
        int assetId,
        UpdateStocktakeItemRequest request,
        CancellationToken ct = default);
    Task<ApiResponse<StocktakeDto>> CompleteAsync(int id, CancellationToken ct = default);
}

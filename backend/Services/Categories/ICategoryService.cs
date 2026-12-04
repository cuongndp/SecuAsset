using backend.Dtos.Categories;
using backend.Dtos.Common;

namespace backend.Services.Categories;

public interface ICategoryService
{
    Task<ApiResponse<List<CategoryDto>>> GetAllAsync(CategoryQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<CategoryDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<CategoryDto>> CreateAsync(SaveCategoryRequest request, CancellationToken ct = default);
    Task<ApiResponse<CategoryDto>> UpdateAsync(int id, SaveCategoryRequest request, CancellationToken ct = default);
    Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default);
}
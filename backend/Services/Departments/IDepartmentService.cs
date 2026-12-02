using backend.Dtos.Common;
using backend.Dtos.Departments;

namespace backend.Services.Departments
{
    public interface IDepartmentService
    {
        Task<ApiResponse<List<DepartmentDto>>> GetAllAsync(DepartmentQueryParams query, CancellationToken ct = default);
        Task<ApiResponse<List<DepartmentMemberDto>>> GetMembersAsync(int id, CancellationToken ct = default);
        Task<ApiResponse<DepartmentDto>> CreateAsync(SaveDepartmentRequest request, CancellationToken ct = default);
        Task<ApiResponse<DepartmentDto>> UpdateAsync(int id, SaveDepartmentRequest request, CancellationToken ct = default);
        Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default);
        Task<ApiResponse<List<DepartmentMemberDto>>> GetManagerOptionsAsync(CancellationToken ct = default);
    }
}

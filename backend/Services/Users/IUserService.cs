using backend.Dtos.Common;
using backend.Dtos.Users;

namespace backend.Services.Users;

public interface IUserService
{
    Task<ApiResponse<List<UserDto>>> GetAllAsync(UserQueryParams query, CancellationToken ct = default);
    Task<ApiResponse<UserDto>> GetByIdAsync(int id, CancellationToken ct = default);
    Task<ApiResponse<UserDto>> CreateAsync(CreateUserRequest request, CancellationToken ct = default);
    Task<ApiResponse<UserDto>> UpdateAsync(int id, UpdateUserRequest request, int currentUserId, CancellationToken ct = default);
    Task<ApiResponse<UserDto>> UpdateStatusAsync(int id, UpdateUserStatusRequest request, int currentUserId, CancellationToken ct = default);
    Task<ApiResponse<object>> DeleteAsync(int id, int currentUserId, CancellationToken ct = default);
}
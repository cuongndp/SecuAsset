using backend.Dtos.Common;
using backend.Dtos.Users;

namespace backend.Services.Users;

public interface IUserService
{
    Task<ApiResponse<List<UserDto>>> GetAllAsync(UserQueryParams query, CancellationToken ct = default);
}
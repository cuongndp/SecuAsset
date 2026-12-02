using backend.Dtos.Common;
using backend.Dtos.Users;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;

namespace backend.Services.Users
{
    public class UserService:IUserService
    {
        private readonly AppDbContext _db;

        public UserService(AppDbContext db)
        {
            _db = db;
        }

        public async Task<ApiResponse<List<UserDto>>> GetAllAsync(UserQueryParams query, CancellationToken ct = default)
        {
            var q = _db.Users
                .AsNoTracking()
                .Where(u => !u.IsDeleted)
                .AsQueryable();
            if (!string.IsNullOrWhiteSpace(query.Search))
            {
                var kw = query.Search.Trim();
                q = q.Where(u =>
                u.FullName.Contains(kw) ||
                (u.Email != null && u.Email.Contains(kw)) ||
                (u.EmployeeCode != null && u.EmployeeCode.Contains(kw)));
            }
            if (!string.IsNullOrWhiteSpace(query.Role) &&
                !string.Equals(query.Role, "ALL", StringComparison.OrdinalIgnoreCase))
            {
                var roleCode = query.Role.Trim().ToUpper();
                q = q.Where(u => u.Role.RoleCode == roleCode);
            }
            if (string.Equals(query.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                q = q.Where(u => u.IsActive);
            else if (string.Equals(query.Status, "LOCKED", StringComparison.OrdinalIgnoreCase))
                q = q.Where(u => !u.IsActive);

            if (query.DepartmentId.HasValue)
                q = q.Where(u => u.DepartmentId == query.DepartmentId.Value);

            var items = await q
                .OrderBy(u => u.FullName)
                .Select(u => new UserDto
                {
                    UserId = u.UserId,
                    EmployeeCode = u.EmployeeCode,
                    Username = u.Username,
                    FullName = u.FullName,
                    Email = u.Email,
                    Phone = u.Phone,
                    Position = u.Position,
                    Role = u.Role.RoleCode,
                    RoleName = u.Role.RoleName,
                    DepartmentId = u.DepartmentId,
                    DepartmentName = u.Department != null ? u.Department.DepartmentName : null,
                    Status = u.IsActive ? "ACTIVE" : "LOCKED",
                    LastLoginAt = u.LastLoginAt,
                    CreatedAt = u.CreatedAt
                })
                .ToListAsync(ct);

            return ApiResponse<List<UserDto>>.Ok(items);

        }
    }
}

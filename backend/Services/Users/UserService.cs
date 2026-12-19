using backend.Dtos.Common;
using backend.Dtos.Users;
using backend.Services.AuditLogs;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;
using StackExchange.Redis;

namespace backend.Services.Users
{
    public class UserService:IUserService
    {
        private readonly AppDbContext _db;
        private readonly IConnectionMultiplexer _redis;
        private readonly IAuditLogService _audit;

        public UserService(AppDbContext db, IConnectionMultiplexer redis, IAuditLogService audit)
        {
            _db = db;
            _redis = redis;
            _audit = audit;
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
                q = q.Where(u => u.IsActive && u.FailedLoginCount < 5);
            else if (string.Equals(query.Status, "LOCKED", StringComparison.OrdinalIgnoreCase))
                q = q.Where(u => !u.IsActive || u.FailedLoginCount >= 5);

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
                    FailedLoginCount = u.FailedLoginCount,
                    LastLoginAt = u.LastLoginAt,
                    CreatedAt = u.CreatedAt
                })
                .ToListAsync(ct);

            return ApiResponse<List<UserDto>>.Ok(items);

        }

        public async Task<ApiResponse<UserDto>> GetByIdAsync(int id, CancellationToken ct = default)
        {
            var user = await _db.Users
                .AsNoTracking()
                .Where(u => u.UserId == id && !u.IsDeleted)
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
                    FailedLoginCount = u.FailedLoginCount,
                    LastLoginAt = u.LastLoginAt,
                    CreatedAt = u.CreatedAt
                })
                .FirstOrDefaultAsync(ct);

            if (user is null)
                return ApiResponse<UserDto>.Fail("Không tìm thấy tài khoản", "NOT_FOUND");

            return ApiResponse<UserDto>.Ok(user);
        }
        public async Task<ApiResponse<UserDto>> CreateAsync(CreateUserRequest request, CancellationToken ct = default)
        {
            var username = request.Username.Trim();
            var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();
            var employeeCode = string.IsNullOrWhiteSpace(request.EmployeeCode) ? null : request.EmployeeCode.Trim();
            var phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
            var position = string.IsNullOrWhiteSpace(request.Position) ? null : request.Position.Trim();

            if (await _db.Users.AnyAsync(u => u.Username == username && !u.IsDeleted, ct))
                return ApiResponse<UserDto>.Fail("Tên đăng nhập đã tồn tại", "DUPLICATE_USERNAME");

            if (email is not null && await _db.Users.AnyAsync(u => u.Email == email && !u.IsDeleted, ct))
                return ApiResponse<UserDto>.Fail("Email này đã được sử dụng", "DUPLICATE_EMAIL");

            if (employeeCode is not null && await _db.Users.AnyAsync(u => u.EmployeeCode == employeeCode && !u.IsDeleted, ct))
                return ApiResponse<UserDto>.Fail("Mã nhân viên đã tồn tại", "DUPLICATE_CODE");

            var roleCode = request.Role.Trim().ToUpperInvariant();
            var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleCode == roleCode && !r.IsDeleted, ct);
            if (role is null)
                return ApiResponse<UserDto>.Fail("Vai trò không hợp lệ", "INVALID_ROLE");

            Department? dept = null;
            if (request.DepartmentId.HasValue)
            {
                dept = await _db.Departments
                    .FirstOrDefaultAsync(d => d.DepartmentId == request.DepartmentId.Value && !d.IsDeleted, ct);
                if (dept is null)
                    return ApiResponse<UserDto>.Fail("Phòng ban không hợp lệ", "INVALID_DEPARTMENT");
            }

            var now = DateTime.UtcNow;
            var entity = new User
            {
                RoleId = role.RoleId,
                DepartmentId = request.DepartmentId,
                EmployeeCode = employeeCode,
                Username = username,
                FullName = request.FullName.Trim(),
                Email = email,
                Phone = phone,
                Position = position,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
                IsActive = !string.Equals(request.Status, "LOCKED", StringComparison.OrdinalIgnoreCase),
                IsDeleted = false,
                FailedLoginCount = 0,
                CreatedAt = now,
                UpdatedAt = now
            };

            _db.Users.Add(entity);
            await _db.SaveChangesAsync(ct);

            await _audit.LogAsync(
                "CREATE_USER",
                "Quản lý tài khoản",
                $"{entity.FullName} (@{entity.Username} · {role.RoleCode})",
                "Users",
                entity.UserId.ToString(),
                ct: ct);

            var dto = new UserDto
            {
                UserId = entity.UserId,
                EmployeeCode = entity.EmployeeCode,
                Username = entity.Username,
                FullName = entity.FullName,
                Email = entity.Email,
                Phone = entity.Phone,
                Position = entity.Position,
                Role = role.RoleCode,
                RoleName = role.RoleName,
                DepartmentId = entity.DepartmentId,
                DepartmentName = dept?.DepartmentName,
                Status = entity.IsActive ? "ACTIVE" : "LOCKED",
                LastLoginAt = entity.LastLoginAt,
                CreatedAt = entity.CreatedAt
            };

            return ApiResponse<UserDto>.Ok(dto, "Đã tạo tài khoản thành công");
        }
        public async Task<ApiResponse<UserDto>> UpdateAsync(int id,UpdateUserRequest request,int currentUserId,CancellationToken ct = default)
        {
            var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == id && !u.IsDeleted, ct);
            if (entity is null)
                return ApiResponse<UserDto>.Fail("Không tìm thấy tài khoản", "NOT_FOUND");

            var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();
            var employeeCode = string.IsNullOrWhiteSpace(request.EmployeeCode) ? null : request.EmployeeCode.Trim();
            var phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
            var position = string.IsNullOrWhiteSpace(request.Position) ? null : request.Position.Trim();

            if (email is not null && await _db.Users.AnyAsync(u => u.Email == email && u.UserId != id && !u.IsDeleted, ct))
                return ApiResponse<UserDto>.Fail("Email này đã được sử dụng", "DUPLICATE_EMAIL");

            if (employeeCode is not null && await _db.Users.AnyAsync(u => u.EmployeeCode == employeeCode && u.UserId != id && !u.IsDeleted, ct))
                return ApiResponse<UserDto>.Fail("Mã nhân viên đã tồn tại", "DUPLICATE_CODE");

            var roleCode = request.Role.Trim().ToUpperInvariant();
            var role = await _db.Roles.FirstOrDefaultAsync(r => r.RoleCode == roleCode && !r.IsDeleted, ct);
            if (role is null)
                return ApiResponse<UserDto>.Fail("Vai trò không hợp lệ", "INVALID_ROLE");

            Department? dept = null;
            if (request.DepartmentId.HasValue)
            {
                dept = await _db.Departments
                    .FirstOrDefaultAsync(d => d.DepartmentId == request.DepartmentId.Value && !d.IsDeleted, ct);
                if (dept is null)
                    return ApiResponse<UserDto>.Fail("Phòng ban không hợp lệ", "INVALID_DEPARTMENT");
            }

            var newIsActive = !string.Equals(request.Status, "LOCKED", StringComparison.OrdinalIgnoreCase);

            if (id == currentUserId && !newIsActive)
                return ApiResponse<UserDto>.Fail("Không thể tự khóa tài khoản đang đăng nhập", "SELF_ACTION");

            if (id == currentUserId && !string.Equals(role.RoleCode, "ADMIN", StringComparison.OrdinalIgnoreCase))
                return ApiResponse<UserDto>.Fail("Không thể tự hạ quyền tài khoản Admin đang đăng nhập", "SELF_ACTION");

            var wasActive = entity.IsActive;
            var roleChanged = entity.RoleId != role.RoleId;

            entity.RoleId = role.RoleId;
            entity.DepartmentId = request.DepartmentId;
            entity.EmployeeCode = employeeCode;
            entity.FullName = request.FullName.Trim();
            entity.Email = email;
            entity.Phone = phone;
            entity.Position = position;
            entity.IsActive = newIsActive;
            entity.UpdatedAt = DateTime.UtcNow;

            if (wasActive && !newIsActive)
                await RevokeAllSessionsAsync(id, "Tài khoản bị khóa", ct);
            else if (roleChanged)
                await RevokeAllSessionsAsync(id, "Vai trò tài khoản đã thay đổi", ct);

            await _db.SaveChangesAsync(ct);

            await _audit.LogAsync(
                "UPDATE_USER",
                "Quản lý tài khoản",
                $"{entity.FullName} (@{entity.Username} · {role.RoleCode})",
                "Users",
                entity.UserId.ToString(),
                status: newIsActive ? "SUCCESS" : "WARNING",
                actorUserId: currentUserId,
                ct: ct);

            var dto = new UserDto
            {
                UserId = entity.UserId,
                EmployeeCode = entity.EmployeeCode,
                Username = entity.Username,
                FullName = entity.FullName,
                Email = entity.Email,
                Phone = entity.Phone,
                Position = entity.Position,
                Role = role.RoleCode,
                RoleName = role.RoleName,
                DepartmentId = entity.DepartmentId,
                DepartmentName = dept?.DepartmentName,
                Status = entity.IsActive ? "ACTIVE" : "LOCKED",
                FailedLoginCount = entity.FailedLoginCount,
                LastLoginAt = entity.LastLoginAt,
                CreatedAt = entity.CreatedAt
            };

            return ApiResponse<UserDto>.Ok(dto, "Đã cập nhật tài khoản thành công");
        }

        private async Task RevokeAllSessionsAsync(int userId, string reason, CancellationToken ct)
        {
            var now = DateTime.UtcNow;
            var sessions = await _db.UserSessions
                .Where(s => s.UserId == userId && s.RevokedAt == null)
                .ToListAsync(ct);

            foreach (var s in sessions)
            {
                s.RevokedAt = now;
                s.RevokedReason = reason;
            }

            try
            {
                var db = _redis.GetDatabase();
                foreach (var s in sessions)
                    await db.KeyDeleteAsync($"auth:session:{s.SessionId}");
            }
            catch
            {
                // Redis lỗi tạm thời không chặn thao tác lưu DB
            }
        }
        public async Task<ApiResponse<UserDto>> UpdateStatusAsync(
    int id,
    UpdateUserStatusRequest request,
    int currentUserId,
    CancellationToken ct = default)
        {
            var entity = await _db.Users
                .Include(u => u.Role)
                .Include(u => u.Department)
                .FirstOrDefaultAsync(u => u.UserId == id && !u.IsDeleted, ct);

            if (entity is null)
                return ApiResponse<UserDto>.Fail("Không tìm thấy tài khoản", "NOT_FOUND");

            var newIsActive = string.Equals(request.Status.Trim(), "ACTIVE", StringComparison.OrdinalIgnoreCase);

            if (id == currentUserId && !newIsActive)
                return ApiResponse<UserDto>.Fail("Không thể tự khóa tài khoản đang đăng nhập", "SELF_ACTION");

            entity.IsActive = newIsActive;
            entity.UpdatedAt = DateTime.UtcNow;

            if (newIsActive)
                entity.FailedLoginCount = 0; // Mở khóa thì reset số lần nhập sai mật khẩu về 0
            else
                await RevokeAllSessionsAsync(id, "Tài khoản bị khóa", ct);

            await _db.SaveChangesAsync(ct);

            await _audit.LogAsync(
                newIsActive ? "UNLOCK_USER" : "LOCK_USER",
                "Quản lý tài khoản",
                $"{entity.FullName} (@{entity.Username})",
                "Users",
                entity.UserId.ToString(),
                status: newIsActive ? "SUCCESS" : "WARNING",
                actorUserId: currentUserId,
                ct: ct);

            var dto = new UserDto
            {
                UserId = entity.UserId,
                EmployeeCode = entity.EmployeeCode,
                Username = entity.Username,
                FullName = entity.FullName,
                Email = entity.Email,
                Phone = entity.Phone,
                Position = entity.Position,
                Role = entity.Role.RoleCode,
                RoleName = entity.Role.RoleName,
                DepartmentId = entity.DepartmentId,
                DepartmentName = entity.Department?.DepartmentName,
                Status = entity.IsActive ? "ACTIVE" : "LOCKED",
                FailedLoginCount = entity.FailedLoginCount,
                LastLoginAt = entity.LastLoginAt,
                CreatedAt = entity.CreatedAt
            };

            var msg = newIsActive ? "Đã mở khóa tài khoản thành công" : "Đã khóa tài khoản thành công";
            return ApiResponse<UserDto>.Ok(dto, msg);
        }
        public async Task<ApiResponse<object>> DeleteAsync(int id, int currentUserId, CancellationToken ct = default)
        {
            if (id == currentUserId)
                return ApiResponse<object>.Fail("Không thể xóa tài khoản đang đăng nhập", "SELF_ACTION");

            var entity = await _db.Users.FirstOrDefaultAsync(u => u.UserId == id && !u.IsDeleted, ct);
            if (entity is null)
                return ApiResponse<object>.Fail("Không tìm thấy tài khoản", "NOT_FOUND");

            var hasAssets = await _db.Assets.AnyAsync(a => a.AssignedUserId == id && !a.IsDeleted, ct);
            if (hasAssets)
                return ApiResponse<object>.Fail(
                    "Không thể xóa tài khoản đang giữ thiết bị. Vui lòng thu hồi thiết bị trước.",
                    "IN_USE");

            var suffix = $"_DEL_{entity.UserId}";
            entity.Username = WithDeletedSuffix(entity.Username, suffix, 50);
            if (entity.Email is not null)
                entity.Email = WithDeletedSuffix(entity.Email, suffix, 150);
            if (entity.EmployeeCode is not null)
                entity.EmployeeCode = WithDeletedSuffix(entity.EmployeeCode, suffix, 30);

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.UpdatedAt = DateTime.UtcNow;

            await RevokeAllSessionsAsync(id, "Tài khoản đã bị xóa", ct);
            await _db.SaveChangesAsync(ct);

            await _audit.LogAsync(
                "DELETE_USER",
                "Quản lý tài khoản",
                $"{entity.FullName} (ID: {entity.UserId})",
                "Users",
                entity.UserId.ToString(),
                status: "WARNING",
                actorUserId: currentUserId,
                ct: ct);

            return ApiResponse<object>.Ok(null, "Đã xóa tài khoản thành công");
        }

        private static string WithDeletedSuffix(string value, string suffix, int maxLength)
        {
            var maxPrefix = Math.Max(0, maxLength - suffix.Length);
            var prefix = value.Length <= maxPrefix ? value : value[..maxPrefix];
            return prefix + suffix;
        }

    }
}

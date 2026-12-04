using backend.Dtos.Auth;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;
using SecuAsset.backend.Services.Token;
using StackExchange.Redis;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;

namespace SecuAsset.backend.Services.Auth;

public class AuthService : IAuthService
{
    private const int MaxFailedAttempts = 5;
    private const int RefreshTokenDays = 7;

    private readonly AppDbContext _context;
    private readonly ITokenServices _tokens;
    private readonly IConnectionMultiplexer _redis;
    private readonly ILogger<AuthService> _logger;

    public AuthService(AppDbContext context,
                       ITokenServices tokens,
                       IConnectionMultiplexer redis,
                       ILogger<AuthService> logger)
    {
        _context = context;
        _tokens = tokens;
        _redis = redis;
        _logger = logger;
    }

    public async Task<LoginResponse> Login(LoginRequest request, string? ip, string userAgent,
                                           CancellationToken ct = default)
    {
        var username = request.Username.Trim();

        var user = await _context.Users
            .Include(u => u.Role)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.Username == username && !u.IsDeleted, ct);

        // 1) không tìm thấy → câu chung, không tiết lộ username có tồn tại
        if (user is null)
            return new LoginResponse { Success = false, Message = "Tên đăng nhập hoặc mật khẩu không đúng" };

        // 2) đã sai đủ 5 lần → chặn trước khi kiểm mật khẩu
        if (user.FailedLoginCount >= MaxFailedAttempts)
            return new LoginResponse
            {
                Success = false,
                Message = "Tài khoản tạm khoá do đăng nhập sai quá nhiều lần. Liên hệ quản trị viên để mở khoá."
            };

        // 3) sai mật khẩu → đếm, có thể vừa chạm ngưỡng
        if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            user.FailedLoginCount++;
            var justLocked = user.FailedLoginCount >= MaxFailedAttempts;
            await _context.SaveChangesAsync(ct);

            return new LoginResponse
            {
                Success = false,
                Message = justLocked
                    ? "Bạn đã nhập sai quá 5 lần. Tài khoản tạm khoá."
                    : "Tên đăng nhập hoặc mật khẩu không đúng"
            };
        }

        // 4) mật khẩu đúng nhưng tài khoản/role không dùng được
        if (!user.IsActive)
            return new LoginResponse { Success = false, Message = "Tài khoản đã bị khoá" };

        if (user.Role is null || user.Role.IsDeleted)
            return new LoginResponse { Success = false, Message = "Vai trò không hợp lệ" };

        // 5) cập nhật trạng thái + tạo phiên
        var now = DateTime.UtcNow;

        user.FailedLoginCount = 0;
        user.LastLoginAt = now;

        var refreshToken = _tokens.GenerateRefreshToken();

        var session = new UserSession
        {
            UserId = user.UserId,
            IssuedAt = now,
            ExpiresAt = now.AddDays(RefreshTokenDays),
            IpAddress = ip,
            UserAgent = userAgent,
            LastUsedAt = now,
            RefreshTokenHash = refreshToken.Hash          // hash → DB
        };

        _context.UserSessions.Add(session);
        await _context.SaveChangesAsync(ct);              // SessionId có sau bước này

        return await IssueAuthResponseAsync(user, session, refreshToken.Token, now, "Không ghi được session vào Redis", ct);
    }

    public async Task<LoginResponse> Refresh(string rawRefreshToken, string? ip, string userAgent,
                                          CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawRefreshToken))
            return new LoginResponse { Success = false, Message = "Không có phiên đăng nhập" };

        var hash = _tokens.HashToken(rawRefreshToken);
        var now = DateTime.UtcNow;

        var session = await _context.UserSessions
            .FirstOrDefaultAsync(s => s.RefreshTokenHash == hash
                                   && s.RevokedAt == null
                                   && s.ExpiresAt > now, ct);

        if (session is null)
            return new LoginResponse { Success = false, Message = "Phiên đăng nhập không hợp lệ hoặc đã hết hạn" };

        var user = await _context.Users
            .Include(u => u.Role)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.UserId == session.UserId && !u.IsDeleted, ct);

        if (user is null || !user.IsActive || user.Role is null || user.Role.IsDeleted)
        {
            session.RevokedAt = now;
            session.RevokedReason = "user_invalid";
            await _context.SaveChangesAsync(ct);
            return new LoginResponse { Success = false, Message = "Tài khoản không còn hiệu lực" };
        }

        var newRefresh = _tokens.GenerateRefreshToken();

        session.RefreshTokenHash = newRefresh.Hash;   // token cũ mất hiệu lực từ đây
        session.LastUsedAt = now;
        session.ExpiresAt = now.AddDays(RefreshTokenDays);
        session.IpAddress = ip;
        session.UserAgent = userAgent;

        await _context.SaveChangesAsync(ct);

        return await IssueAuthResponseAsync(user, session, newRefresh.Token, now, "Không ghi được session vào Redis khi refresh", ct);
    }

    public async Task<bool> Logout(Guid sessionId, int userId, CancellationToken ct = default)
    {
        var session = await _context.UserSessions
            .FirstOrDefaultAsync(s => s.SessionId == sessionId && s.UserId == userId, ct);

        if (session is null)
            return false;

        if (session.RevokedAt is null)
        {
            session.RevokedAt = DateTime.UtcNow;
            session.RevokedReason = "logout";
            await _context.SaveChangesAsync(ct);
        }

        try
        {
            await _redis.GetDatabase().KeyDeleteAsync($"auth:session:{sessionId}");
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không xoá được session Redis khi logout");
        }

        return true;
    }

    private async Task<LoginResponse> IssueAuthResponseAsync(
        User user,
        UserSession session,
        string rawRefreshToken,
        DateTime now,
        string redisWarnMessage,
        CancellationToken ct)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Role, user.Role.RoleCode),
            new("sid", session.SessionId.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var tokenResult = _tokens.GenerateAccessToken(claims);

        try
        {
            var ttl = (tokenResult.ExpiresAt - now) + TimeSpan.FromMinutes(5);
            await _redis.GetDatabase().StringSetAsync(
                $"auth:session:{session.SessionId}",
                JsonSerializer.Serialize(new
                {
                    userId = user.UserId,
                    roleCode = user.Role.RoleCode,
                    issuedAt = now
                }),
                ttl);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, redisWarnMessage);
        }

        var permissions = await GetPermissionsForRoleAsync(user.RoleId, ct);

        return new LoginResponse
        {
            Success = true,
            AccessToken = tokenResult.Token,
            ExpiresAt = tokenResult.ExpiresAt,
            RefreshToken = rawRefreshToken,
            User = new UserInfoDto
            {
                UserId = user.UserId,
                EmployeeCode = user.EmployeeCode,
                Username = user.Username,
                FullName = user.FullName,
                Email = user.Email,
                Phone = user.Phone,
                Position = user.Position,
                RoleCode = user.Role.RoleCode,
                RoleName = user.Role.RoleName,
                DepartmentId = user.DepartmentId,
                DepartmentName = user.Department?.DepartmentName,
                Permissions = permissions
            }
        };
    }

    private async Task<List<string>> GetPermissionsForRoleAsync(int roleId, CancellationToken ct)
    {
        var rolePerms = await _context.RolePermissions
            .Include(rp => rp.Permission)
            .Where(rp => rp.RoleId == roleId)
            .ToListAsync(ct);

        var result = new List<string>();
        foreach (var rp in rolePerms)
        {
            var code = rp.Permission.PermissionCode;
            if (rp.CanView) result.Add($"{code}.view");
            if (rp.CanCreate) result.Add($"{code}.create");
            if (rp.CanUpdate) result.Add($"{code}.update");
            if (rp.CanDelete) result.Add($"{code}.delete");
        }
        return result;
    }
}

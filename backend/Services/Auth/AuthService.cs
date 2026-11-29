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

        if (user.Role is null)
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

        // 6) access token
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Role, user.Role.RoleCode),
            new("sid", session.SessionId.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var tokenResult = _tokens.GenerateAccessToken(claims);

        // 7) cache phiên (mất Redis không ảnh hưởng đăng nhập)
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
            _logger.LogWarning(ex, "Không ghi được session vào Redis");
        }

        return new LoginResponse
        {
            Success = true,
            AccessToken = tokenResult.Token,
            ExpiresAt = tokenResult.ExpiresAt,
            RefreshToken = refreshToken.Token,            // token thô → controller ghi cookie
            User = new UserInfoDto
            {
                UserId = user.UserId,
                Username = user.Username,
                FullName = user.FullName,
                RoleCode = user.Role.RoleCode,
                RoleName = user.Role.RoleName
            }
        };
    }

    public async Task<RegisterResponse> Register(RegisterRequest request, CancellationToken ct = default)
    {
        var username = request.Username.Trim();

        var exists = await _context.Users
            .AnyAsync(u => u.Username == username && !u.IsDeleted, ct);
        if (exists)
            return new RegisterResponse { Success = false, Message = "Tên đăng nhập đã tồn tại" };

        var role = await _context.Roles
            .FirstOrDefaultAsync(r => r.RoleCode == request.RoleCode && !r.IsDeleted, ct);
        if (role is null)
            return new RegisterResponse { Success = false, Message = "Vai trò không hợp lệ" };

        var now = DateTime.UtcNow;
        var user = new User
        {
            RoleId = role.RoleId,
            Username = username,
            FullName = request.FullName.Trim(),
            Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim(),
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            IsActive = true,
            IsDeleted = false,
            FailedLoginCount = 0,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync(ct);

        return new RegisterResponse { Success = true, Message = "Tạo thành công tài khoản" };
    }
}
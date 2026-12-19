using backend.Authorization;
using backend.Dtos.Auth;
using backend.Dtos.Common;
using backend.Services.AuditLogs;
using backend.Services.Email;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;
using SecuAsset.backend.Services.Token;
using StackExchange.Redis;
using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;

namespace SecuAsset.backend.Services.Auth;

public class AuthService : IAuthService
{
    private const int MaxFailedAttempts = 5;
    private const int RefreshTokenDays = 7;

    private readonly AppDbContext _context;
    private readonly ITokenServices _tokens;
    private readonly IConnectionMultiplexer _redis;
    private readonly IPermissionCacheService _permCache;
    private readonly IAuditLogService _audit;
    private readonly IEmailService _email;
    private readonly ILogger<AuthService> _logger;

    public AuthService(AppDbContext context,
                       ITokenServices tokens,
                       IConnectionMultiplexer redis,
                       IPermissionCacheService permCache,
                       IAuditLogService audit,
                       IEmailService email,
                       ILogger<AuthService> logger)
    {
        _context = context;
        _tokens = tokens;
        _redis = redis;
        _permCache = permCache;
        _audit = audit;
        _email = email;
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

            await _audit.LogAsync(
                justLocked ? "AUTO_LOCK_USER" : "LOGIN_FAILED",
                "Xác thực hệ thống",
                justLocked ? $"Khóa tự động tài khoản {user.Username} sau 5 lần sai mật khẩu" : $"Sai mật khẩu ({user.Username})",
                "Users",
                user.UserId.ToString(),
                status: justLocked ? "WARNING" : "FAILED",
                actorUserId: user.UserId,
                actorEmail: user.Email ?? user.Username,
                actorName: user.FullName,
                roleCode: user.Role?.RoleCode,
                ipAddress: ip,
                ct: ct);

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

        await _audit.LogAsync(
            "LOGIN",
            "Xác thực hệ thống",
            $"Đăng nhập thành công ({user.Username})",
            "Users",
            user.UserId.ToString(),
            status: "SUCCESS",
            actorUserId: user.UserId,
            actorEmail: user.Email ?? user.Username,
            actorName: user.FullName,
            roleCode: user.Role.RoleCode,
            ipAddress: ip,
            ct: ct);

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

    public async Task<ApiResponse<UserInfoDto>> GetMeAsync(int userId, CancellationToken ct = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Include(u => u.Role)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.UserId == userId && !u.IsDeleted && u.IsActive, ct);

        if (user is null)
            return ApiResponse<UserInfoDto>.Fail("Không tìm thấy thông tin tài khoản", "NOT_FOUND");

        var dto = await BuildUserInfoAsync(user, ct);
        return ApiResponse<UserInfoDto>.Ok(dto);
    }

    public async Task<ApiResponse<UserInfoDto>> UpdateProfileAsync(
        int userId,
        UpdateProfileRequest request,
        CancellationToken ct = default)
    {
        var user = await _context.Users
            .Include(u => u.Role)
            .Include(u => u.Department)
            .FirstOrDefaultAsync(u => u.UserId == userId && !u.IsDeleted && u.IsActive, ct);

        if (user is null)
            return ApiResponse<UserInfoDto>.Fail("Không tìm thấy thông tin tài khoản", "NOT_FOUND");

        var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim();
        var phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();

        if (email is not null &&
            await _context.Users.AnyAsync(u => u.Email == email && u.UserId != userId && !u.IsDeleted, ct))
        {
            return ApiResponse<UserInfoDto>.Fail("Email này đã được sử dụng", "DUPLICATE_EMAIL");
        }

        user.FullName = request.FullName.Trim();
        user.Email = email;
        user.Phone = phone;
        user.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_PROFILE",
            "Hồ sơ cá nhân",
            $"{user.FullName} ({user.Username})",
            "Users",
            user.UserId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email ?? user.Username,
            actorName: user.FullName,
            roleCode: user.Role.RoleCode,
            ct: ct);

        var dto = await BuildUserInfoAsync(user, ct);
        return ApiResponse<UserInfoDto>.Ok(dto, "Đã cập nhật thông tin cá nhân");
    }

    public async Task<ApiResponse<object>> ChangePasswordAsync(
        int userId,
        ChangePasswordRequest request,
        Guid? currentSessionId = null,
        CancellationToken ct = default)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.UserId == userId && !u.IsDeleted && u.IsActive, ct);

        if (user is null)
            return ApiResponse<object>.Fail("Không tìm thấy thông tin tài khoản", "NOT_FOUND");

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
            return ApiResponse<object>.Fail("Mật khẩu hiện tại không đúng", "INVALID_PASSWORD");

        if (request.NewPassword == request.CurrentPassword)
            return ApiResponse<object>.Fail("Mật khẩu mới không được trùng mật khẩu hiện tại", "SAME_PASSWORD");

        var now = DateTime.UtcNow;
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        user.UpdatedAt = now;

        // Thu hồi các phiên đăng nhập khác (giữ nguyên phiên hiện tại)
        var otherSessions = await _context.UserSessions
            .Where(s => s.UserId == userId && s.RevokedAt == null &&
                        (!currentSessionId.HasValue || s.SessionId != currentSessionId.Value))
            .ToListAsync(ct);

        foreach (var s in otherSessions)
        {
            s.RevokedAt = now;
            s.RevokedReason = "password_changed";
        }

        await _context.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CHANGE_PASSWORD",
            "Hồ sơ cá nhân",
            $"Đổi mật khẩu tài khoản {user.Username}",
            "Users",
            user.UserId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email ?? user.Username,
            actorName: user.FullName,
            ct: ct);

        try
        {
            var db = _redis.GetDatabase();
            foreach (var s in otherSessions)
                await db.KeyDeleteAsync($"auth:session:{s.SessionId}");
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không xoá được session Redis của phiên khác khi đổi mật khẩu");
        }

        return ApiResponse<object>.Ok(null, "Đổi mật khẩu thành công");
    }

    public async Task<ApiResponse<object>> ForgotPasswordAsync(
        ForgotPasswordRequest request,
        string? ip,
        CancellationToken ct = default)
    {
        var identifier = request.Identifier.Trim();
        var user = await _context.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => !u.IsDeleted && (u.Username == identifier || u.Email == identifier), ct);

        if (user is null)
        {
            return ApiResponse<object>.Ok(
                null,
                "Nếu tài khoản tồn tại và có email hợp lệ, mã OTP 6 chữ số đã được gửi.");
        }

        if (!user.IsActive)
            return ApiResponse<object>.Fail("Tài khoản đã bị quản trị viên khóa, không thể tự khôi phục qua OTP.", "ACCOUNT_LOCKED");

        if (string.IsNullOrWhiteSpace(user.Email))
            return ApiResponse<object>.Fail("Tài khoản chưa được cập nhật email nhận OTP. Vui lòng liên hệ quản trị viên.", "MISSING_EMAIL");

        var db = _redis.GetDatabase();
        var cooldownKey = $"auth:otp:cooldown:{user.UserId}";
        var otpKey = $"auth:otp:reset:{user.UserId}";

        try
        {
            if (await db.KeyExistsAsync(cooldownKey))
                return ApiResponse<object>.Fail("Vui lòng chờ 60 giây trước khi yêu cầu gửi lại mã OTP.", "OTP_COOLDOWN");
        }
        catch (RedisConnectionException)
        {
            return ApiResponse<object>.Fail("Dịch vụ Redis tạm thời không khả dụng. Vui lòng thử lại sau.", "REDIS_UNAVAILABLE");
        }

        var otp = RandomNumberGenerator.GetInt32(100000, 1_000_000).ToString();
        var payload = JsonSerializer.Serialize(new ResetOtpState
        {
            Hash = _tokens.HashToken(otp),
            Attempts = 0,
        });

        try
        {
            await db.StringSetAsync(otpKey, payload, TimeSpan.FromMinutes(5));
            await db.StringSetAsync(cooldownKey, "1", TimeSpan.FromSeconds(60));
        }
        catch (RedisConnectionException)
        {
            return ApiResponse<object>.Fail("Không thể lưu mã OTP vào Redis. Vui lòng thử lại sau.", "REDIS_UNAVAILABLE");
        }

        var safeName = WebUtility.HtmlEncode(user.FullName);
        var htmlBody = $"""
            <div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:6px;background:#ffffff">
              <h2 style="margin:0 0 12px;color:#0b1f3a;font-size:18px">Khôi phục mật khẩu &amp; mở khóa tài khoản SecuAM</h2>
              <p style="margin:0 0 12px;color:#334155;font-size:14px">Xin chào <strong>{safeName}</strong>,</p>
              <p style="margin:0 0 16px;color:#334155;font-size:14px">Mã xác thực OTP để đặt lại mật khẩu và mở khóa tài khoản của bạn là:</p>
              <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#1d4ed8;background:#eff6ff;border:1px solid #bfdbfe;padding:14px 20px;text-align:center;border-radius:4px;margin-bottom:16px">{otp}</div>
              <p style="margin:0 0 8px;color:#475569;font-size:13px">Mã có hiệu lực trong <strong>5 phút</strong> và chỉ dùng 1 lần.</p>
              <p style="margin:0;color:#64748b;font-size:12px">Nếu bạn không yêu cầu thao tác này, vui lòng bỏ qua email này.</p>
            </div>
            """;

        try
        {
            await _email.SendAsync(user.Email, "[SecuAM] Mã OTP đặt lại mật khẩu", htmlBody, ct);
        }
        catch
        {
            try
            {
                await db.KeyDeleteAsync(otpKey);
                await db.KeyDeleteAsync(cooldownKey);
            }
            catch { /* ignore cleanup error */ }

            return ApiResponse<object>.Fail(
                "Không thể gửi email OTP lúc này. Hãy kiểm tra lại cấu hình SMTP.",
                "EMAIL_SEND_FAILED");
        }

        await _audit.LogAsync(
            "REQUEST_PASSWORD_RESET_OTP",
            "Xác thực hệ thống",
            $"Gửi OTP khôi phục mật khẩu tới {MaskEmail(user.Email)} ({user.Username})",
            "Users",
            user.UserId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email,
            actorName: user.FullName,
            roleCode: user.Role?.RoleCode,
            ipAddress: ip,
            ct: ct);

        var masked = MaskEmail(user.Email);
        return ApiResponse<object>.Ok(
            new { maskedEmail = masked },
            $"Đã gửi mã OTP gồm 6 chữ số tới {masked} (hiệu lực 5 phút).");
    }

    public async Task<ApiResponse<object>> ResetPasswordWithOtpAsync(
        ResetPasswordWithOtpRequest request,
        string? ip,
        CancellationToken ct = default)
    {
        var identifier = request.Identifier.Trim();
        var otp = request.Otp.Trim();

        var user = await _context.Users
            .Include(u => u.Role)
            .FirstOrDefaultAsync(u => !u.IsDeleted && (u.Username == identifier || u.Email == identifier), ct);

        if (user is null || !user.IsActive)
            return ApiResponse<object>.Fail("Tài khoản không tồn tại hoặc đã bị quản trị viên khóa.", "ACCOUNT_INVALID");

        var db = _redis.GetDatabase();
        var otpKey = $"auth:otp:reset:{user.UserId}";
        var cooldownKey = $"auth:otp:cooldown:{user.UserId}";

        RedisValue rawOtp;
        TimeSpan? remainingTtl;
        try
        {
            rawOtp = await db.StringGetAsync(otpKey);
            remainingTtl = await db.KeyTimeToLiveAsync(otpKey);
        }
        catch (RedisConnectionException)
        {
            return ApiResponse<object>.Fail("Dịch vụ Redis tạm thời không khả dụng. Vui lòng thử lại sau.", "REDIS_UNAVAILABLE");
        }

        if (rawOtp.IsNullOrEmpty)
            return ApiResponse<object>.Fail("Mã OTP đã hết hạn hoặc chưa được yêu cầu.", "OTP_EXPIRED");

        var state = JsonSerializer.Deserialize<ResetOtpState>(rawOtp.ToString());
        if (state is null)
            return ApiResponse<object>.Fail("Dữ liệu OTP không hợp lệ. Vui lòng yêu cầu mã mới.", "OTP_INVALID");

        if (state.Attempts >= MaxFailedAttempts)
        {
            await db.KeyDeleteAsync(otpKey);
            return ApiResponse<object>.Fail("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.", "OTP_LOCKED");
        }

        if (!string.Equals(_tokens.HashToken(otp), state.Hash, StringComparison.Ordinal))
        {
            state.Attempts++;
            if (state.Attempts >= MaxFailedAttempts)
            {
                await db.KeyDeleteAsync(otpKey);
                return ApiResponse<object>.Fail("Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.", "OTP_LOCKED");
            }

            await db.StringSetAsync(
                otpKey,
                JsonSerializer.Serialize(state),
                remainingTtl is { TotalSeconds: > 1 } ? remainingTtl.Value : TimeSpan.FromMinutes(1));

            return ApiResponse<object>.Fail(
                $"Mã OTP không chính xác (còn {MaxFailedAttempts - state.Attempts} lần thử).",
                "INVALID_OTP");
        }

        var now = DateTime.UtcNow;
        var wasAutoLocked = user.FailedLoginCount >= MaxFailedAttempts;

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        user.FailedLoginCount = 0;
        user.UpdatedAt = now;

        var activeSessions = await _context.UserSessions
            .Where(s => s.UserId == user.UserId && s.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var s in activeSessions)
        {
            s.RevokedAt = now;
            s.RevokedReason = "password_reset_otp";
        }

        await _context.SaveChangesAsync(ct);

        try
        {
            await db.KeyDeleteAsync(otpKey);
            await db.KeyDeleteAsync(cooldownKey);
            foreach (var s in activeSessions)
                await db.KeyDeleteAsync($"auth:session:{s.SessionId}");
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Không xoá được cache OTP/session trên Redis sau khi reset mật khẩu");
        }

        await _audit.LogAsync(
            "RESET_PASSWORD_OTP",
            "Xác thực hệ thống",
            wasAutoLocked
                ? $"Đặt lại mật khẩu và mở khóa tài khoản {user.Username} qua OTP Email"
                : $"Đặt lại mật khẩu tài khoản {user.Username} qua OTP Email",
            "Users",
            user.UserId.ToString(),
            actorUserId: user.UserId,
            actorEmail: user.Email ?? user.Username,
            actorName: user.FullName,
            roleCode: user.Role?.RoleCode,
            ipAddress: ip,
            ct: ct);

        return ApiResponse<object>.Ok(
            null,
            wasAutoLocked
                ? "Đặt lại mật khẩu và mở khóa tài khoản thành công. Vui lòng đăng nhập lại."
                : "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.");
    }

    private sealed class ResetOtpState
    {
        public string Hash { get; set; } = string.Empty;
        public int Attempts { get; set; }
    }

    private static string MaskEmail(string email)
    {
        var atIndex = email.IndexOf('@');
        if (atIndex <= 1) return email;
        var local = email[..atIndex];
        var domain = email[atIndex..];
        var visible = Math.Min(2, local.Length);
        return $"{local[..visible]}***{domain}";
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

        var userInfo = await BuildUserInfoAsync(user, ct);

        return new LoginResponse
        {
            Success = true,
            AccessToken = tokenResult.Token,
            ExpiresAt = tokenResult.ExpiresAt,
            RefreshToken = rawRefreshToken,
            User = userInfo
        };
    }

    private async Task<UserInfoDto> BuildUserInfoAsync(User user, CancellationToken ct)
    {
        var permissions = await _permCache.GetPermissionsByRoleCodeAsync(user.Role.RoleCode, ct);

        return new UserInfoDto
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
        };
    }
}

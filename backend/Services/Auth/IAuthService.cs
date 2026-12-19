using System;
using backend.Dtos.Auth;
using backend.Dtos.Common;

public interface IAuthService
{
    Task<LoginResponse> Login(LoginRequest request,string?ip,string userAgent,CancellationToken ct=default);
    Task<LoginResponse> Refresh(string rawRefreshToken, string? ip, string userAgent,CancellationToken ct = default);
    Task<bool> Logout(Guid sessionId, int userId, CancellationToken ct = default);
    Task<ApiResponse<UserInfoDto>> GetMeAsync(int userId, CancellationToken ct = default);
    Task<ApiResponse<UserInfoDto>> UpdateProfileAsync(int userId, UpdateProfileRequest request, CancellationToken ct = default);
    Task<ApiResponse<object>> ChangePasswordAsync(int userId, ChangePasswordRequest request, Guid? currentSessionId = null, CancellationToken ct = default);
    Task<ApiResponse<object>> ForgotPasswordAsync(ForgotPasswordRequest request, string? ip, CancellationToken ct = default);
    Task<ApiResponse<object>> ResetPasswordWithOtpAsync(ResetPasswordWithOtpRequest request, string? ip, CancellationToken ct = default);
}

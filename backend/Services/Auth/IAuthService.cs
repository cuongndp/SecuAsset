using System;
using backend.Dtos.Auth;

public interface IAuthService
{
    Task<RegisterResponse> Register(RegisterRequest request, CancellationToken ct = default);
    Task<LoginResponse> Login(LoginRequest request,string?ip,string userAgent,CancellationToken ct=default);
}

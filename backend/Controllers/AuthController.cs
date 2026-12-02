using System.Security.Claims;
using backend.Authorization;
using backend.Dtos.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/auth")]                       // literal: khớp Path "/api/auth" của cookie
    public class AuthController : ControllerBase
    {
        private const string CookieName = "rt";
        private const string CookiePath = "/api/auth";

        private readonly IAuthService _authService;

        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }

        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
            var userAgent = Request.Headers.UserAgent.ToString();

            var result = await _authService.Login(request, ip, userAgent, ct);

            if (!result.Success)
                return Unauthorized(result);

            if (!string.IsNullOrEmpty(result.RefreshToken))
                SetRefreshCookie(result.RefreshToken);

            return Ok(result);
        }

        [AllowAnonymous]
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh(CancellationToken ct)
        {
            if (!Request.Cookies.TryGetValue(CookieName, out var raw) || string.IsNullOrWhiteSpace(raw))
                return Unauthorized(new LoginResponse { Success = false, Message = "Không có phiên đăng nhập" });

            var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
            var userAgent = Request.Headers.UserAgent.ToString();

            var result = await _authService.Refresh(raw, ip, userAgent, ct);

            if (!result.Success)
            {
                Response.Cookies.Delete(CookieName, new CookieOptions { Path = CookiePath });
                return Unauthorized(result);
            }

            SetRefreshCookie(result.RefreshToken!);
            return Ok(result);
        }

        [Authorize]
        [HasPermission(Perms.Users, PermissionAction.Create)]
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
        {
            // chỉ ADMIN được tạo tài khoản ADMIN
            if (!User.IsInRole("ADMIN") && request.RoleCode == "ADMIN")
                return Forbid();

            var result = await _authService.Register(request, ct);

            return result.Success ? Ok(result) : BadRequest(result);
        }

        [Authorize]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout(CancellationToken ct)
        {
            var sidRaw = User.FindFirstValue("sid");
            var userIdRaw = User.FindFirstValue(ClaimTypes.NameIdentifier);

            if (!Guid.TryParse(sidRaw, out var sid) || !int.TryParse(userIdRaw, out var userId))
                return Unauthorized(new { success = false, message = "Token không hợp lệ" });

            await _authService.Logout(sid, userId, ct);

            Response.Cookies.Delete(CookieName, new CookieOptions { Path = CookiePath });

            return NoContent();
        }

        private void SetRefreshCookie(string token)
        {
            Response.Cookies.Append(CookieName, token, new CookieOptions
            {
                HttpOnly = true,
                Secure = Request.IsHttps,
                SameSite = SameSiteMode.Lax,
                Path = CookiePath,
                Expires = DateTimeOffset.UtcNow.AddDays(7)
            });
        }
    }
}
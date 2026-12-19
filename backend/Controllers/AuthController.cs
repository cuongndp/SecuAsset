using System.Security.Claims;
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
        [HttpPost("logout")]
        public async Task<IActionResult> Logout(CancellationToken ct)
        {
            var sidRaw = User.FindFirstValue("sid");
            if (!Guid.TryParse(sidRaw, out var sid) || !TryGetCurrentUserId(out var userId))
                return Unauthorized(new { success = false, message = "Token không hợp lệ" });

            await _authService.Logout(sid, userId, ct);

            Response.Cookies.Delete(CookieName, new CookieOptions { Path = CookiePath });

            return NoContent();
        }

        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> Me(CancellationToken ct)
        {
            if (!TryGetCurrentUserId(out var userId))
                return Unauthorized(new { success = false, message = "Token không hợp lệ" });

            var res = await _authService.GetMeAsync(userId, ct);
            return res.Success ? Ok(res) : NotFound(res);
        }

        [Authorize]
        [HttpPut("profile")]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request, CancellationToken ct)
        {
            if (!TryGetCurrentUserId(out var userId))
                return Unauthorized(new { success = false, message = "Token không hợp lệ" });

            var res = await _authService.UpdateProfileAsync(userId, request, ct);
            if (!res.Success)
                return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

            return Ok(res);
        }

        [Authorize]
        [HttpPut("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
        {
            if (!TryGetCurrentUserId(out var userId))
                return Unauthorized(new { success = false, message = "Token không hợp lệ" });

            Guid? currentSid = Guid.TryParse(User.FindFirstValue("sid"), out var parsedSid) ? parsedSid : null;
            var res = await _authService.ChangePasswordAsync(userId, request, currentSid, ct);
            if (!res.Success)
                return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

            return Ok(res);
        }

        [AllowAnonymous]
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
            var res = await _authService.ForgotPasswordAsync(request, ip, ct);
            if (!res.Success)
            {
                if (res.Code == "OTP_COOLDOWN") return StatusCode(StatusCodes.Status429TooManyRequests, res);
                return BadRequest(res);
            }

            return Ok(res);
        }

        [AllowAnonymous]
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordWithOtpRequest request, CancellationToken ct)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
            var res = await _authService.ResetPasswordWithOtpAsync(request, ip, ct);
            if (!res.Success)
                return BadRequest(res);

            Response.Cookies.Delete(CookieName, new CookieOptions { Path = CookiePath });
            return Ok(res);
        }

        private bool TryGetCurrentUserId(out int userId) =>
            int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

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
using backend.Authorization;
using backend.Dtos.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Threading.Tasks;
namespace backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        public AuthController(IAuthService authService)
        {
            _authService = authService;
        }
        [AllowAnonymous]
        [HttpPost("Login")]
        public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
            var userAgent = Request.Headers.UserAgent.ToString();
            var result= await _authService.Login(request, ip, userAgent, ct);
            if (!result.Success)
                return Unauthorized(result);

            if (!string.IsNullOrEmpty(result.RefreshToken))
            {
                Response.Cookies.Append("rt", result.RefreshToken, new CookieOptions
                {
                    HttpOnly = true,
                    Secure = Request.IsHttps,
                    SameSite = SameSiteMode.Lax,
                    Path = "/api/auth",                // khớp route ở trên
                    Expires = DateTimeOffset.UtcNow.AddDays(7)
                });
            }

            return Ok(result);

        }
        [HttpPost("Register")]
        [Authorize]
        [HasPermission(Perms.Users, PermissionAction.Create)]
        public async Task<IActionResult> Register([FromBody] RegisterRequest request)
        {
            var result = await _authService.Register(request);
                return Ok(result);
        }
    }
}

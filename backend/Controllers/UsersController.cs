using backend.Authorization;
using backend.Dtos.Users;
using backend.Services.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace backend.Controllers
{
    [ApiController]
    [Route("api/users")]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _service;

        public UsersController(IUserService service)
        {
            _service = service;
        }
        [HttpGet]
        [HasPermission(Perms.Users, PermissionAction.View)]
        public async Task<IActionResult> GetAll([FromQuery] UserQueryParams query, CancellationToken ct)
        {
            var res = await _service.GetAllAsync(query, ct);
            return Ok(res);
        }
        [HttpGet("{id:int}")]
        [HasPermission(Perms.Users, PermissionAction.View)]
        public async Task<IActionResult> GetById(int id, CancellationToken ct)
        {
            var res = await _service.GetByIdAsync(id, ct);
            return res.Success ? Ok(res) : NotFound(res);
        }
        [HttpPost]
        [HasPermission(Perms.Users, PermissionAction.Create)]
        public async Task<IActionResult> Create([FromBody] CreateUserRequest request, CancellationToken ct)
        {
            var res = await _service.CreateAsync(request, ct);
            return res.Success ? Ok(res) : BadRequest(res);
        }
        [HttpPut("{id:int}")]
        [HasPermission(Perms.Users, PermissionAction.Update)]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateUserRequest request, CancellationToken ct)
        {
            var userIdRaw = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdRaw, out var currentUserId))
                return Unauthorized();

            var res = await _service.UpdateAsync(id, request, currentUserId, ct);
            if (!res.Success)
                return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

            return Ok(res);
        }
        [HttpPatch("{id:int}/status")]
        [HasPermission(Perms.Users, PermissionAction.Update)]
        public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateUserStatusRequest request, CancellationToken ct)
        {
            var 
            var userIdRaw = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdRaw, out var currentUserId))
                return Unauthorized();

            var res = await _service.UpdateStatusAsync(id, request, currentUserId, ct);
            if (!res.Success)
                return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

            return Ok(res);
        }
        [HttpDelete("{id:int}")]
        [HasPermission(Perms.Users, PermissionAction.Delete)]
        public async Task<IActionResult> Delete(int id, CancellationToken ct)
        {
            var userIdRaw = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdRaw, out var currentUserId))
                return Unauthorized();

            var res = await _service.DeleteAsync(id, currentUserId, ct);
            if (!res.Success)
                return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

            return Ok(res);
        }
    }
}

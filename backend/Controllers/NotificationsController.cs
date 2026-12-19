using backend.Services.Notifications;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;

    public NotificationsController(INotificationService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetMyNotifications([FromQuery] int limit = 20, CancellationToken ct = default)
    {
        var res = await _service.GetMyNotificationsAsync(limit, ct);
        return res.Success ? Ok(res) : Unauthorized(res);
    }

    [HttpPatch("{id:int}/read")]
    public async Task<IActionResult> MarkAsRead(int id, CancellationToken ct = default)
    {
        var res = await _service.MarkAsReadAsync(id, ct);
        if (!res.Success)
            return res.Code == "UNAUTHORIZED" ? Unauthorized(res) : NotFound(res);

        return Ok(res);
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllAsRead(CancellationToken ct = default)
    {
        var res = await _service.MarkAllAsReadAsync(ct);
        return res.Success ? Ok(res) : Unauthorized(res);
    }
}

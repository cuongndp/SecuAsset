using backend.Authorization;
using backend.Services.Dashboard;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize]
public class AdminDashboardController : ControllerBase
{
    private readonly IAdminDashboardService _service;

    public AdminDashboardController(IAdminDashboardService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.AdminDashboard, PermissionAction.View)]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var res = await _service.GetAsync(ct);
        return Ok(res);
    }
}

using backend.Authorization;
using backend.Services.Dashboard;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/manager/dashboard")]
[Authorize]
public class ManagerDashboardController : ControllerBase
{
    private readonly IManagerDashboardService _service;

    public ManagerDashboardController(IManagerDashboardService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.ManagerDashboard, PermissionAction.View)]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var res = await _service.GetAsync(ct);
        return Ok(res);
    }
}

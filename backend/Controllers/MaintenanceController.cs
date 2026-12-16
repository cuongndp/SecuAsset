using backend.Authorization;
using backend.Dtos.Maintenance;
using backend.Services.Maintenance;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/maintenance")]
[Authorize]
public class MaintenanceController : ControllerBase
{
    private readonly IMaintenanceService _service;

    public MaintenanceController(IMaintenanceService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Maintenance, PermissionAction.View)]
    public async Task<IActionResult> GetAll([FromQuery] MaintenanceQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(query, ct);
        return Ok(res);
    }

    [HttpPost]
    [HasPermission(Perms.Maintenance, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] SaveMaintenanceRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpPut("{id:int}")]
    [HasPermission(Perms.Maintenance, PermissionAction.Update)]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateMaintenanceRequest request, CancellationToken ct)
    {
        var res = await _service.UpdateAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}

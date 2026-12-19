using backend.Authorization;
using backend.Dtos.Employee;
using backend.Services.Employee;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/employee")]
[Authorize]
public class EmployeeAssetsController : ControllerBase
{
    private readonly IEmployeeService _service;

    public EmployeeAssetsController(IEmployeeService service)
    {
        _service = service;
    }

    [HttpGet("dashboard")]
    [HasPermission(Perms.EmployeeAssets, PermissionAction.View)]
    public async Task<IActionResult> GetDashboard(CancellationToken ct)
    {
        var res = await _service.GetDashboardAsync(ct);
        return res.Success ? Ok(res) : Unauthorized(res);
    }

    [HttpGet("assets")]
    [HasPermission(Perms.EmployeeAssets, PermissionAction.View)]
    public async Task<IActionResult> GetMyAssets([FromQuery] EmployeeAssetQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetMyAssetsAsync(query, ct);
        return res.Success ? Ok(res) : Unauthorized(res);
    }

    [HttpGet("assets/{id:int}")]
    [HasPermission(Perms.EmployeeAssets, PermissionAction.View)]
    public async Task<IActionResult> GetMyAssetById(int id, CancellationToken ct)
    {
        var res = await _service.GetMyAssetByIdAsync(id, ct);
        if (!res.Success)
            return res.Code == "UNAUTHORIZED" ? Unauthorized(res) : NotFound(res);

        return Ok(res);
    }

    [HttpPost("assets/{id:int}/confirm-handover")]
    [HasPermission(Perms.EmployeeAssets, PermissionAction.Update)]
    public async Task<IActionResult> ConfirmHandover(int id, CancellationToken ct)
    {
        var res = await _service.ConfirmHandoverAsync(id, ct);
        if (!res.Success)
        {
            if (res.Code == "UNAUTHORIZED") return Unauthorized(res);
            if (res.Code == "NOT_FOUND") return NotFound(res);
            return BadRequest(res);
        }

        return Ok(res);
    }

    [HttpPost("assets/{id:int}/request-return")]
    [HasPermission(Perms.EmployeeAssets, PermissionAction.Create)]
    public async Task<IActionResult> RequestReturn(int id, [FromBody] RequestAssetReturnDto request, CancellationToken ct)
    {
        var res = await _service.RequestReturnAsync(id, request, ct);
        if (!res.Success)
        {
            if (res.Code == "UNAUTHORIZED") return Unauthorized(res);
            if (res.Code == "NOT_FOUND") return NotFound(res);
            return BadRequest(res);
        }

        return Ok(res);
    }
}

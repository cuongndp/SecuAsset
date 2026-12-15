using backend.Authorization;
using backend.Dtos.RepairRequests;
using backend.Services.RepairRequests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/repair-requests")]
[Authorize]
public class RepairRequestsController : ControllerBase
{
    private readonly IRepairRequestService _service;

    public RepairRequestsController(IRepairRequestService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Maintenance, PermissionAction.View)]
    public async Task<IActionResult> GetAll([FromQuery] RepairRequestQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(query, ct);
        if (!res.Success)
            return res.Code == "UNAUTHORIZED" ? Unauthorized(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpPost]
    [HasPermission(Perms.Maintenance, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] CreateRepairRequestDto request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        if (!res.Success)
        {
            if (res.Code == "NOT_FOUND") return NotFound(res);
            if (res.Code == "FORBIDDEN") return StatusCode(403, res);
            return BadRequest(res);
        }

        return Ok(res);
    }

    [HttpPatch("{id:int}/status")]
    [HasPermission(Perms.Maintenance, PermissionAction.Update)]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateRepairRequestStatusDto request, CancellationToken ct)
    {
        var res = await _service.UpdateStatusAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}

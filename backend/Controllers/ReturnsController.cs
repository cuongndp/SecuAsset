using backend.Authorization;
using backend.Dtos.Returns;
using backend.Services.Returns;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/returns")]
[Authorize]
public class ReturnsController : ControllerBase
{
    private readonly IReturnService _service;

    public ReturnsController(IReturnService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Assets, PermissionAction.View)]
    public async Task<IActionResult> GetAll([FromQuery] string? search, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(search, ct);
        return Ok(res);
    }

    [HttpPost]
    [HasPermission(Perms.Assets, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] CreateReturnRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}

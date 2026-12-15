using backend.Authorization;
using backend.Dtos.Settings;
using backend.Services.Settings;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/settings")]
[Authorize]
public class SettingsController : ControllerBase
{
    private readonly ISettingService _service;

    public SettingsController(ISettingService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Settings, PermissionAction.View)]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var res = await _service.GetAsync(ct);
        return Ok(res);
    }

    [HttpPut]
    [HasPermission(Perms.Settings, PermissionAction.Update)]
    public async Task<IActionResult> Update([FromBody] UpdateSystemSettingsRequest request, CancellationToken ct)
    {
        var res = await _service.UpdateAsync(request, ct);
        return res.Success ? Ok(res) : BadRequest(res);
    }
}

using backend.Authorization;
using backend.Dtos.Assets;
using backend.Services.Assets;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/assets")]
[Authorize]
public class AssetsController : ControllerBase
{
    private readonly IAssetService _service;

    public AssetsController(IAssetService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Assets, PermissionAction.View)]
    public async Task<IActionResult> GetAll([FromQuery] AssetQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(query, ct);
        return Ok(res);
    }

    [HttpGet("{id:int}")]
    [HasPermission(Perms.Assets, PermissionAction.View)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        var res = await _service.GetByIdAsync(id, ct);
        return res.Success ? Ok(res) : NotFound(res);
    }

    [HttpPost]
    [HasPermission(Perms.Assets, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] SaveAssetRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        return res.Success ? Ok(res) : BadRequest(res);
    }

    [HttpPut("{id:int}")]
    [HasPermission(Perms.Assets, PermissionAction.Update)]
    public async Task<IActionResult> Update(int id, [FromBody] SaveAssetRequest request, CancellationToken ct)
    {
        var res = await _service.UpdateAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpPatch("{id:int}/dispose")]
    [HasPermission(Perms.Assets, PermissionAction.Update)]
    public async Task<IActionResult> Dispose(int id, CancellationToken ct)
    {
        var res = await _service.DisposeAsync(id, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpDelete("{id:int}")]
    [HasPermission(Perms.Assets, PermissionAction.Delete)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var res = await _service.DeleteAsync(id, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpGet("{id:int}/qrcode")]
    public async Task<IActionResult> GetQrCode(int id, CancellationToken ct)
    {
        var res = await _service.GetQrCodeAsync(id, ct);
        return res.Success ? Ok(res) : NotFound(res);
    }

    [HttpPost("{id:int}/qrcode/regenerate")]
    [HasPermission(Perms.Assets, PermissionAction.Update)]
    public async Task<IActionResult> RegenerateQrCode(int id, [FromBody] RegenerateQrRequest request, CancellationToken ct)
    {
        var res = await _service.RegenerateQrCodeAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpGet("qrcode/scan")]
    public async Task<IActionResult> ScanQrCode([FromQuery] string code, CancellationToken ct)
    {
        var res = await _service.ScanQrCodeAsync(code, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}

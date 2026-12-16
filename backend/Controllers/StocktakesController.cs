using backend.Authorization;
using backend.Dtos.Stocktakes;
using backend.Services.Stocktakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/stocktakes")]
[Authorize]
public class StocktakesController : ControllerBase
{
    private readonly IStocktakeService _service;

    public StocktakesController(IStocktakeService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Reports, PermissionAction.View)]
    public async Task<IActionResult> GetAll(CancellationToken ct)
    {
        var res = await _service.GetAllAsync(ct);
        return Ok(res);
    }

    [HttpPost]
    [HasPermission(Perms.Reports, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] CreateStocktakeRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        if (!res.Success)
            return res.Code == "UNAUTHORIZED" ? Unauthorized(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpPut("{id:int}/items/{assetId:int}")]
    [HasPermission(Perms.Reports, PermissionAction.Update)]
    public async Task<IActionResult> UpdateItem(
        int id,
        int assetId,
        [FromBody] UpdateStocktakeItemRequest request,
        CancellationToken ct)
    {
        var res = await _service.UpdateItemAsync(id, assetId, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpPost("{id:int}/complete")]
    [HasPermission(Perms.Reports, PermissionAction.Update)]
    public async Task<IActionResult> Complete(int id, CancellationToken ct)
    {
        var res = await _service.CompleteAsync(id, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}

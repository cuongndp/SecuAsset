using backend.Authorization;
using backend.Dtos.Reports;
using backend.Services.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/reports")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly IReportService _service;

    public ReportsController(IReportService service)
    {
        _service = service;
    }

    [HttpGet("assets")]
    [HasPermission(Perms.Reports, PermissionAction.View)]
    public async Task<IActionResult> GetAssetReport([FromQuery] AssetReportQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAssetReportAsync(query, ct);
        return Ok(res);
    }
}

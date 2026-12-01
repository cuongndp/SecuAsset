using backend.Dtos.Departments;
using backend.Services.Departments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/departments")]
public class DepartmentsController : ControllerBase
{
    private readonly IDepartmentService _service;

    public DepartmentsController(IDepartmentService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] DepartmentQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(query, ct);
        return Ok(res);
    }

    [HttpGet("{id:int}/users")]
    [Authorize(Roles = "ADMIN,MANAGER")]
    public async Task<IActionResult> GetMembers(int id, CancellationToken ct)
    {
        var res = await _service.GetMembersAsync(id, ct);
        return res.Success ? Ok(res) : NotFound(res);
    }

    [HttpPost]
    [Authorize(Roles = "ADMIN")]
    public async Task<IActionResult> Create([FromBody] SaveDepartmentRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        return res.Success ? Ok(res) : BadRequest(res);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = "ADMIN")]
    public async Task<IActionResult> Update(int id, [FromBody] SaveDepartmentRequest request, CancellationToken ct)
    {
        var res = await _service.UpdateAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);
        return Ok(res);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "ADMIN")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var res = await _service.DeleteAsync(id, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);
        return Ok(res);
    }
    [HttpGet("manager-options")]
    [Authorize(Roles = "ADMIN,MANAGER")]
    public async Task<IActionResult> GetManagerOptions(CancellationToken ct)
    {
        var result = await _service.GetManagerOptionsAsync(ct);
        return Ok(result);
    }
}
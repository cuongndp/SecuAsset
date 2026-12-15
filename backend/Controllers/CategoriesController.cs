using backend.Authorization;
using backend.Dtos.Categories;
using backend.Services.Categories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace backend.Controllers;

[ApiController]
[Route("api/categories")]
[Authorize]
public class CategoriesController : ControllerBase
{
    private readonly ICategoryService _service;

    public CategoriesController(ICategoryService service)
    {
        _service = service;
    }

    [HttpGet]
    [HasPermission(Perms.Categories, PermissionAction.View)]
    public async Task<IActionResult> GetAll([FromQuery] CategoryQueryParams query, CancellationToken ct)
    {
        var res = await _service.GetAllAsync(query, ct);
        return Ok(res);
    }

    [HttpGet("{id:int}")]
    [HasPermission(Perms.Categories, PermissionAction.View)]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        var res = await _service.GetByIdAsync(id, ct);
        return res.Success ? Ok(res) : NotFound(res);
    }

    [HttpPost]
    [HasPermission(Perms.Categories, PermissionAction.Create)]
    public async Task<IActionResult> Create([FromBody] SaveCategoryRequest request, CancellationToken ct)
    {
        var res = await _service.CreateAsync(request, ct);
        return res.Success ? Ok(res) : BadRequest(res);
    }

    [HttpPut("{id:int}")]
    [HasPermission(Perms.Categories, PermissionAction.Update)]
    public async Task<IActionResult> Update(int id, [FromBody] SaveCategoryRequest request, CancellationToken ct)
    {
        var res = await _service.UpdateAsync(id, request, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }

    [HttpDelete("{id:int}")]
    [HasPermission(Perms.Categories, PermissionAction.Delete)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var res = await _service.DeleteAsync(id, ct);
        if (!res.Success)
            return res.Code == "NOT_FOUND" ? NotFound(res) : BadRequest(res);

        return Ok(res);
    }
}
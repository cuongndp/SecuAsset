using backend.Dtos.Categories;
using backend.Dtos.Common;
using backend.Services.AuditLogs;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Categories;

public class CategoryService : ICategoryService
{
    private readonly AppDbContext _db;
    private readonly IAuditLogService _audit;

    public CategoryService(AppDbContext db, IAuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task<ApiResponse<List<CategoryDto>>> GetAllAsync(
        CategoryQueryParams query,
        CancellationToken ct = default)
    {
        var q = _db.Categories
            .AsNoTracking()
            .Where(c => !c.IsDeleted)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(c =>
                c.CategoryCode.Contains(kw) ||
                c.CategoryName.Contains(kw) ||
                c.Prefix.Contains(kw) ||
                (c.Description != null && c.Description.Contains(kw)));
        }

        if (string.Equals(query.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(c => c.IsActive);
        else if (string.Equals(query.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(c => !c.IsActive);

        var items = await ProjectToDto(q.OrderBy(c => c.CategoryName)).ToListAsync(ct);
        return ApiResponse<List<CategoryDto>>.Ok(items);
    }

    public async Task<ApiResponse<CategoryDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var item = await ProjectToDto(
                _db.Categories.AsNoTracking().Where(c => c.CategoryId == id && !c.IsDeleted))
            .FirstOrDefaultAsync(ct);

        if (item is null)
            return ApiResponse<CategoryDto>.Fail("Không tìm thấy danh mục", "NOT_FOUND");

        return ApiResponse<CategoryDto>.Ok(item);
    }

    public async Task<ApiResponse<CategoryDto>> CreateAsync(SaveCategoryRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await _db.Categories.AnyAsync(c => c.CategoryCode == code && !c.IsDeleted, ct))
            return ApiResponse<CategoryDto>.Fail("Mã danh mục đã tồn tại", "DUPLICATE_CODE");

        var entity = new Category
        {
            CategoryCode = code,
            CategoryName = request.Name.Trim(),
            Prefix = request.Prefix.Trim().ToUpperInvariant(),
            DepreciationYears = request.DepreciationYears,
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            IsActive = !string.Equals(request.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase),
            IsDeleted = false,
        };

        _db.Categories.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_CATEGORY",
            "Danh mục tài sản",
            $"{entity.CategoryCode} — {entity.CategoryName}",
            "Categories",
            entity.CategoryId.ToString(),
            ct: ct);

        var dto = new CategoryDto
        {
            CategoryId = entity.CategoryId,
            Code = entity.CategoryCode,
            Name = entity.CategoryName,
            Prefix = entity.Prefix,
            DepreciationYears = entity.DepreciationYears,
            Description = entity.Description,
            Status = entity.IsActive ? "ACTIVE" : "INACTIVE",
        };

        return ApiResponse<CategoryDto>.Ok(dto, "Đã thêm danh mục thành công");
    }

    public async Task<ApiResponse<CategoryDto>> UpdateAsync(
        int id,
        SaveCategoryRequest request,
        CancellationToken ct = default)
    {
        var entity = await _db.Categories.FirstOrDefaultAsync(c => c.CategoryId == id && !c.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<CategoryDto>.Fail("Không tìm thấy danh mục", "NOT_FOUND");

        var code = request.Code.Trim().ToUpperInvariant();
        if (await _db.Categories.AnyAsync(c => c.CategoryCode == code && c.CategoryId != id && !c.IsDeleted, ct))
            return ApiResponse<CategoryDto>.Fail("Mã danh mục đã tồn tại", "DUPLICATE_CODE");

        entity.CategoryCode = code;
        entity.CategoryName = request.Name.Trim();
        entity.Prefix = request.Prefix.Trim().ToUpperInvariant();
        entity.DepreciationYears = request.DepreciationYears;
        entity.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        entity.IsActive = !string.Equals(request.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase);

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_CATEGORY",
            "Danh mục tài sản",
            $"{entity.CategoryCode} — {entity.CategoryName}",
            "Categories",
            entity.CategoryId.ToString(),
            ct: ct);

        var dto = await ProjectToDto(
                _db.Categories.AsNoTracking().Where(c => c.CategoryId == id && !c.IsDeleted))
            .FirstAsync(ct);

        return ApiResponse<CategoryDto>.Ok(dto, "Đã cập nhật danh mục thành công");
    }

    public async Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Categories.FirstOrDefaultAsync(c => c.CategoryId == id && !c.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<object>.Fail("Không tìm thấy danh mục", "NOT_FOUND");

        var hasAssets = await _db.Assets.AnyAsync(a => a.CategoryId == id && !a.IsDeleted, ct);
        if (hasAssets)
            return ApiResponse<object>.Fail(
                "Không thể xóa danh mục đang có tài sản trực thuộc",
                "IN_USE");

        var suffix = $"_DEL_{entity.CategoryId}";
        var maxPrefix = Math.Max(0, 30 - suffix.Length);
        var codePrefix = entity.CategoryCode.Length <= maxPrefix
            ? entity.CategoryCode
            : entity.CategoryCode[..maxPrefix];

        entity.CategoryCode = codePrefix + suffix;
        entity.IsDeleted = true;
        entity.IsActive = false;
        entity.DeletedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "DELETE_CATEGORY",
            "Danh mục tài sản",
            $"{entity.CategoryName} (ID: {entity.CategoryId})",
            "Categories",
            entity.CategoryId.ToString(),
            status: "WARNING",
            ct: ct);

        return ApiResponse<object>.Ok(null, "Đã xóa danh mục thành công");
    }

    private static IQueryable<CategoryDto> ProjectToDto(IQueryable<Category> query) =>
        query.Select(c => new CategoryDto
        {
            CategoryId = c.CategoryId,
            Code = c.CategoryCode,
            Name = c.CategoryName,
            Prefix = c.Prefix,
            DepreciationYears = c.DepreciationYears,
            Description = c.Description,
            Status = c.IsActive ? "ACTIVE" : "INACTIVE",
            AssetCount = c.Assets.Count(a => !a.IsDeleted),
            TotalValue = c.Assets
                .Where(a => !a.IsDeleted)
                .Sum(a => a.PurchasePrice ?? 0m),
            InUseCount = c.Assets.Count(a => !a.IsDeleted && a.Status.StatusCode == "IN_USE"),
            InStockCount = c.Assets.Count(a => !a.IsDeleted && a.Status.StatusCode == "IN_STOCK"),
            IssueCount = c.Assets.Count(a => !a.IsDeleted &&
                (a.Status.StatusCode == "BROKEN" || a.Status.StatusCode == "MAINTENANCE"))
        });
}

using backend.Dtos.Common;
using backend.Dtos.Locations;
using backend.Services.AuditLogs;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Locations;

public class LocationService : ILocationService
{
    private readonly AppDbContext _db;
    private readonly IAuditLogService _audit;

    public LocationService(AppDbContext db, IAuditLogService audit)
    {
        _db = db;
        _audit = audit;
    }

    public async Task<ApiResponse<List<LocationDto>>> GetAllAsync(
        LocationQueryParams query,
        CancellationToken ct = default)
    {
        var q = _db.Locations
            .AsNoTracking()
            .Where(l => !l.IsDeleted)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var kw = query.Search.Trim();
            q = q.Where(l =>
                l.LocationCode.Contains(kw) ||
                l.LocationName.Contains(kw) ||
                (l.Building != null && l.Building.Contains(kw)) ||
                (l.Room != null && l.Room.Contains(kw)));
        }

        if (!string.IsNullOrWhiteSpace(query.AreaType) &&
            !string.Equals(query.AreaType, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var area = query.AreaType.Trim();
            q = q.Where(l => l.AreaType == area);
        }

        if (string.Equals(query.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(l => l.IsActive);
        else if (string.Equals(query.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase))
            q = q.Where(l => !l.IsActive);

        var items = await ProjectToDto(q.OrderBy(l => l.LocationName)).ToListAsync(ct);
        return ApiResponse<List<LocationDto>>.Ok(items);
    }

    public async Task<ApiResponse<LocationDto>> GetByIdAsync(int id, CancellationToken ct = default)
    {
        var item = await ProjectToDto(
                _db.Locations.AsNoTracking().Where(l => l.LocationId == id && !l.IsDeleted))
            .FirstOrDefaultAsync(ct);

        if (item is null)
            return ApiResponse<LocationDto>.Fail("Không tìm thấy vị trí", "NOT_FOUND");

        return ApiResponse<LocationDto>.Ok(item);
    }

    public async Task<ApiResponse<LocationDto>> CreateAsync(SaveLocationRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await _db.Locations.AnyAsync(l => l.LocationCode == code && !l.IsDeleted, ct))
            return ApiResponse<LocationDto>.Fail("Mã vị trí đã tồn tại", "DUPLICATE_CODE");

        if (request.ParentId.HasValue)
        {
            var parentExists = await _db.Locations
                .AnyAsync(l => l.LocationId == request.ParentId.Value && !l.IsDeleted, ct);
            if (!parentExists)
                return ApiResponse<LocationDto>.Fail("Vị trí cha không hợp lệ", "INVALID_PARENT");
        }

        var entity = new Location { IsDeleted = false };
        ApplySaveFields(entity, request, code);

        _db.Locations.Add(entity);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_LOCATION",
            "Quản lý vị trí",
            $"{entity.LocationCode} — {entity.LocationName}",
            "Locations",
            entity.LocationId.ToString(),
            ct: ct);

        var dto = new LocationDto
        {
            LocationId = entity.LocationId,
            Code = entity.LocationCode,
            Name = entity.LocationName,
            Building = entity.Building,
            Floor = entity.Floor,
            Room = entity.Room,
            AreaType = entity.AreaType,
            Capacity = entity.Capacity,
            ParentId = entity.ParentId,
            Description = entity.Description,
            Status = entity.IsActive ? "ACTIVE" : "INACTIVE",
        };

        return ApiResponse<LocationDto>.Ok(dto, "Đã thêm vị trí thành công");
    }

    public async Task<ApiResponse<LocationDto>> UpdateAsync(
        int id,
        SaveLocationRequest request,
        CancellationToken ct = default)
    {
        var entity = await _db.Locations.FirstOrDefaultAsync(l => l.LocationId == id && !l.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<LocationDto>.Fail("Không tìm thấy vị trí", "NOT_FOUND");

        var code = request.Code.Trim().ToUpperInvariant();
        if (await _db.Locations.AnyAsync(l => l.LocationCode == code && l.LocationId != id && !l.IsDeleted, ct))
            return ApiResponse<LocationDto>.Fail("Mã vị trí đã tồn tại", "DUPLICATE_CODE");

        if (request.ParentId.HasValue)
        {
            if (request.ParentId.Value == id)
                return ApiResponse<LocationDto>.Fail("Vị trí không thể làm cha của chính nó", "INVALID_PARENT");

            var parentExists = await _db.Locations
                .AnyAsync(l => l.LocationId == request.ParentId.Value && !l.IsDeleted, ct);
            if (!parentExists)
                return ApiResponse<LocationDto>.Fail("Vị trí cha không hợp lệ", "INVALID_PARENT");
        }

        ApplySaveFields(entity, request, code);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "UPDATE_LOCATION",
            "Quản lý vị trí",
            $"{entity.LocationCode} — {entity.LocationName}",
            "Locations",
            entity.LocationId.ToString(),
            ct: ct);

        var dto = await ProjectToDto(
                _db.Locations.AsNoTracking().Where(l => l.LocationId == id && !l.IsDeleted))
            .FirstAsync(ct);

        return ApiResponse<LocationDto>.Ok(dto, "Đã cập nhật vị trí thành công");
    }

    public async Task<ApiResponse<object>> DeleteAsync(int id, CancellationToken ct = default)
    {
        var entity = await _db.Locations.FirstOrDefaultAsync(l => l.LocationId == id && !l.IsDeleted, ct);
        if (entity is null)
            return ApiResponse<object>.Fail("Không tìm thấy vị trí", "NOT_FOUND");

        var hasAssets = await _db.Assets.AnyAsync(a => a.LocationId == id && !a.IsDeleted, ct);
        if (hasAssets)
            return ApiResponse<object>.Fail(
                "Không thể xóa vị trí đang có thiết bị đặt tại đây",
                "IN_USE");

        var hasChildren = await _db.Locations.AnyAsync(l => l.ParentId == id && !l.IsDeleted, ct);
        if (hasChildren)
            return ApiResponse<object>.Fail(
                "Không thể xóa vị trí đang chứa vị trí con trực thuộc",
                "IN_USE");

        var suffix = $"_DEL_{entity.LocationId}";
        var maxPrefix = Math.Max(0, 30 - suffix.Length);
        var codePrefix = entity.LocationCode.Length <= maxPrefix
            ? entity.LocationCode
            : entity.LocationCode[..maxPrefix];

        entity.LocationCode = codePrefix + suffix;
        entity.IsDeleted = true;
        entity.IsActive = false;
        entity.DeletedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "DELETE_LOCATION",
            "Quản lý vị trí",
            $"{entity.LocationName} (ID: {entity.LocationId})",
            "Locations",
            entity.LocationId.ToString(),
            status: "WARNING",
            ct: ct);

        return ApiResponse<object>.Ok(null, "Đã xóa vị trí thành công");
    }

    private static void ApplySaveFields(Location entity, SaveLocationRequest request, string normalizedCode)
    {
        entity.LocationCode = normalizedCode;
        entity.LocationName = request.Name.Trim();
        entity.Building = request.Building.Trim();
        entity.Floor = string.IsNullOrWhiteSpace(request.Floor) ? null : request.Floor.Trim();
        entity.Room = string.IsNullOrWhiteSpace(request.Room) ? null : request.Room.Trim();
        entity.AreaType = string.IsNullOrWhiteSpace(request.AreaType) ? null : request.AreaType.Trim();
        entity.Capacity = request.Capacity;
        entity.ParentId = request.ParentId;
        entity.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        entity.IsActive = !string.Equals(request.Status, "INACTIVE", StringComparison.OrdinalIgnoreCase);
    }

    private static IQueryable<LocationDto> ProjectToDto(IQueryable<Location> query) =>
        query.Select(l => new LocationDto
        {
            LocationId = l.LocationId,
            Code = l.LocationCode,
            Name = l.LocationName,
            Building = l.Building,
            Floor = l.Floor,
            Room = l.Room,
            AreaType = l.AreaType,
            Capacity = l.Capacity,
            ParentId = l.ParentId,
            Description = l.Description,
            Status = l.IsActive ? "ACTIVE" : "INACTIVE",
            AssetCount = l.Assets.Count(a => !a.IsDeleted),
        });
}

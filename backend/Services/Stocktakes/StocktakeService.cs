using System.Security.Claims;
using backend.Dtos.Common;
using backend.Dtos.Stocktakes;
using backend.Services.AuditLogs;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;
using SecuAsset.Api.Models;

namespace backend.Services.Stocktakes;

public class StocktakeService : IStocktakeService
{
    private static readonly HashSet<string> AllowedActualStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "IN_USE", "IN_STOCK", "MAINTENANCE", "BROKEN", "DISPOSED", "MISSING"
    };

    private readonly AppDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IAuditLogService _audit;

    public StocktakeService(
        AppDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IAuditLogService audit)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _audit = audit;
    }

    public async Task<ApiResponse<List<StocktakeDto>>> GetAllAsync(CancellationToken ct = default)
    {
        var items = await _db.Stocktakes
            .AsNoTracking()
            .OrderByDescending(s => s.CreatedDate)
            .ThenByDescending(s => s.StocktakeId)
            .Select(s => new StocktakeDto
            {
                StocktakeId = s.StocktakeId,
                StocktakeCode = s.StocktakeCode,
                Title = s.Title,
                AuditorId = s.AuditorId,
                AuditorName = s.Auditor.FullName,
                CreatedDate = s.CreatedDate,
                Status = s.Status,
                CompletedAt = s.CompletedAt,
                Items = s.Items
                    .Where(i => !i.Asset.IsDeleted)
                    .OrderBy(i => i.Asset.AssetCode)
                    .Select(i => new StocktakeItemDto
                    {
                        StocktakeItemId = i.StocktakeItemId,
                        AssetId = i.AssetId,
                        AssetCode = i.Asset.AssetCode,
                        AssetName = i.Asset.Name,
                        ExpectedLocationId = i.ExpectedLocationId,
                        ExpectedLocationName = i.ExpectedLocation != null ? i.ExpectedLocation.LocationName : null,
                        ActualLocationId = i.ActualLocationId,
                        ActualLocationName = i.ActualLocation != null ? i.ActualLocation.LocationName : null,
                        ExpectedStatusCode = i.ExpectedStatusCode,
                        ActualStatusCode = i.ActualStatusCode,
                        Result = i.Result,
                        Note = i.Note,
                    })
                    .ToList(),
            })
            .ToListAsync(ct);

        return ApiResponse<List<StocktakeDto>>.Ok(items);
    }

    public async Task<ApiResponse<StocktakeDto>> CreateAsync(CreateStocktakeRequest request, CancellationToken ct = default)
    {
        if (!int.TryParse(_httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier), out var auditorId))
            return ApiResponse<StocktakeDto>.Fail("Không xác định được người phụ trách kiểm kê.", "UNAUTHORIZED");

        var auditor = await _db.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.UserId == auditorId && !u.IsDeleted, ct);
        if (auditor is null)
            return ApiResponse<StocktakeDto>.Fail("Tài khoản không hợp lệ.", "UNAUTHORIZED");

        var activeAssets = await _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted && a.Status.StatusCode != "DISPOSED")
            .Select(a => new
            {
                a.AssetId,
                a.LocationId,
                StatusCode = a.Status.StatusCode,
            })
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        var nextNum = (await _db.Stocktakes.CountAsync(ct)) + 1;
        var code = $"KK-{nextNum:D4}";
        while (await _db.Stocktakes.AnyAsync(s => s.StocktakeCode == code, ct))
        {
            nextNum++;
            code = $"KK-{nextNum:D4}";
        }

        var stocktake = new Stocktake
        {
            StocktakeCode = code,
            Title = request.Title.Trim(),
            AuditorId = auditor.UserId,
            CreatedDate = now,
            Status = "IN_PROGRESS",
            Items = activeAssets.Select(a => new StocktakeItem
            {
                AssetId = a.AssetId,
                ExpectedLocationId = a.LocationId,
                ActualLocationId = a.LocationId,
                ExpectedStatusCode = a.StatusCode,
                ActualStatusCode = a.StatusCode,
                Result = "MATCH",
            }).ToList(),
        };

        _db.Stocktakes.Add(stocktake);
        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "CREATE_STOCKTAKE",
            "Kiểm kê tài sản",
            $"{code}: {stocktake.Title} ({activeAssets.Count} thiết bị)",
            "Stocktakes",
            stocktake.StocktakeId.ToString(),
            actorUserId: auditor.UserId,
            actorName: auditor.FullName,
            ct: ct);

        var dto = await LoadSingleDtoAsync(stocktake.StocktakeId, ct);
        return ApiResponse<StocktakeDto>.Ok(dto!, $"Đã khởi tạo kỳ kiểm kê {code} thành công");
    }

    public async Task<ApiResponse<StocktakeItemDto>> UpdateItemAsync(
        int stocktakeId,
        int assetId,
        UpdateStocktakeItemRequest request,
        CancellationToken ct = default)
    {
        var stocktake = await _db.Stocktakes
            .FirstOrDefaultAsync(s => s.StocktakeId == stocktakeId, ct);
        if (stocktake is null)
            return ApiResponse<StocktakeItemDto>.Fail("Không tìm thấy kỳ kiểm kê.", "NOT_FOUND");

        if (string.Equals(stocktake.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<StocktakeItemDto>.Fail("Kỳ kiểm kê đã chốt, không thể chỉnh sửa.", "STOCKTAKE_COMPLETED");

        var item = await _db.StocktakeItems
            .Include(i => i.Asset)
            .Include(i => i.ExpectedLocation)
            .FirstOrDefaultAsync(i => i.StocktakeId == stocktakeId && i.AssetId == assetId, ct);

        if (item is null)
            return ApiResponse<StocktakeItemDto>.Fail("Không tìm thấy thiết bị trong kỳ kiểm kê.", "NOT_FOUND");

        var actualStatus = request.ActualStatusCode.Trim().ToUpperInvariant();
        if (!AllowedActualStatuses.Contains(actualStatus))
            return ApiResponse<StocktakeItemDto>.Fail("Tình trạng thực tế không hợp lệ.", "INVALID_STATUS");

        Location? actualLoc = null;
        if (request.ActualLocationId.HasValue)
        {
            actualLoc = await _db.Locations
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.LocationId == request.ActualLocationId.Value && !l.IsDeleted, ct);
            if (actualLoc is null)
                return ApiResponse<StocktakeItemDto>.Fail("Vị trí thực tế không hợp lệ.", "INVALID_LOCATION");
        }

        var result = "MATCH";
        if (actualStatus == "MISSING" || !request.ActualLocationId.HasValue)
        {
            result = "MISSING";
        }
        else if (request.ActualLocationId != item.ExpectedLocationId)
        {
            result = "MISMATCH_LOCATION";
        }
        else if (!string.Equals(actualStatus, item.ExpectedStatusCode, StringComparison.OrdinalIgnoreCase))
        {
            result = "MISMATCH_STATUS";
        }

        item.ActualLocationId = request.ActualLocationId;
        item.ActualStatusCode = actualStatus;
        item.Result = result;
        item.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        await _db.SaveChangesAsync(ct);

        return ApiResponse<StocktakeItemDto>.Ok(new StocktakeItemDto
        {
            StocktakeItemId = item.StocktakeItemId,
            AssetId = item.AssetId,
            AssetCode = item.Asset.AssetCode,
            AssetName = item.Asset.Name,
            ExpectedLocationId = item.ExpectedLocationId,
            ExpectedLocationName = item.ExpectedLocation?.LocationName,
            ActualLocationId = item.ActualLocationId,
            ActualLocationName = actualLoc?.LocationName,
            ExpectedStatusCode = item.ExpectedStatusCode,
            ActualStatusCode = item.ActualStatusCode,
            Result = item.Result,
            Note = item.Note,
        });
    }

    public async Task<ApiResponse<StocktakeDto>> CompleteAsync(int id, CancellationToken ct = default)
    {
        var stocktake = await _db.Stocktakes.FirstOrDefaultAsync(s => s.StocktakeId == id, ct);
        if (stocktake is null)
            return ApiResponse<StocktakeDto>.Fail("Không tìm thấy kỳ kiểm kê.", "NOT_FOUND");

        if (string.Equals(stocktake.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
            return ApiResponse<StocktakeDto>.Fail("Kỳ kiểm kê này đã được chốt trước đó.", "ALREADY_COMPLETED");

        stocktake.Status = "COMPLETED";
        stocktake.CompletedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(ct);

        await _audit.LogAsync(
            "COMPLETE_STOCKTAKE",
            "Kiểm kê tài sản",
            $"{stocktake.StocktakeCode}: {stocktake.Title}",
            "Stocktakes",
            stocktake.StocktakeId.ToString(),
            ct: ct);

        var dto = await LoadSingleDtoAsync(stocktake.StocktakeId, ct);
        return ApiResponse<StocktakeDto>.Ok(dto!, $"Đã chốt kỳ kiểm kê {stocktake.StocktakeCode}");
    }

    private async Task<StocktakeDto?> LoadSingleDtoAsync(int id, CancellationToken ct)
    {
        return await _db.Stocktakes
            .AsNoTracking()
            .Where(s => s.StocktakeId == id)
            .Select(s => new StocktakeDto
            {
                StocktakeId = s.StocktakeId,
                StocktakeCode = s.StocktakeCode,
                Title = s.Title,
                AuditorId = s.AuditorId,
                AuditorName = s.Auditor.FullName,
                CreatedDate = s.CreatedDate,
                Status = s.Status,
                CompletedAt = s.CompletedAt,
                Items = s.Items
                    .Where(i => !i.Asset.IsDeleted)
                    .OrderBy(i => i.Asset.AssetCode)
                    .Select(i => new StocktakeItemDto
                    {
                        StocktakeItemId = i.StocktakeItemId,
                        AssetId = i.AssetId,
                        AssetCode = i.Asset.AssetCode,
                        AssetName = i.Asset.Name,
                        ExpectedLocationId = i.ExpectedLocationId,
                        ExpectedLocationName = i.ExpectedLocation != null ? i.ExpectedLocation.LocationName : null,
                        ActualLocationId = i.ActualLocationId,
                        ActualLocationName = i.ActualLocation != null ? i.ActualLocation.LocationName : null,
                        ExpectedStatusCode = i.ExpectedStatusCode,
                        ActualStatusCode = i.ActualStatusCode,
                        Result = i.Result,
                        Note = i.Note,
                    })
                    .ToList(),
            })
            .FirstOrDefaultAsync(ct);
    }
}

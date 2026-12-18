using backend.Dtos.Common;
using backend.Dtos.Dashboard;
using backend.Dtos.RepairRequests;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;

namespace backend.Services.Dashboard;

public class ManagerDashboardService : IManagerDashboardService
{
    private readonly AppDbContext _db;

    public ManagerDashboardService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<ManagerDashboardDto>> GetAsync(CancellationToken ct = default)
    {
        var statusGroups = await _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted)
            .GroupBy(a => a.Status.StatusCode)
            .Select(g => new { StatusCode = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var statusMap = statusGroups.ToDictionary(x => x.StatusCode, x => x.Count, StringComparer.OrdinalIgnoreCase);

        var byCategory = await _db.Categories
            .AsNoTracking()
            .Where(c => !c.IsDeleted && c.IsActive)
            .OrderBy(c => c.CategoryId)
            .Select(c => new CategoryAssetCountDto
            {
                CategoryId = c.CategoryId,
                CategoryName = c.CategoryName,
                Count = c.Assets.Count(a => !a.IsDeleted),
            })
            .ToListAsync(ct);

        var pendingRepairCount = await _db.RepairRequests
            .AsNoTracking()
            .CountAsync(r => r.Status == "PENDING" || r.Status == "APPROVED", ct);

        var recentRepairRequests = await _db.RepairRequests
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.RequestId)
            .Take(5)
            .Select(r => new RepairRequestDto
            {
                RequestId = r.RequestId,
                RequestCode = r.RequestCode,
                AssetId = r.AssetId,
                AssetCode = r.Asset.AssetCode,
                AssetName = r.Asset.Name,
                RequesterId = r.RequesterId,
                RequesterName = r.Requester.FullName,
                RequesterEmail = r.Requester.Email ?? string.Empty,
                RequestType = r.RequestType,
                IssueType = r.IssueType,
                Priority = r.Priority,
                Description = r.Description,
                ImageUrl = r.ImageUrl,
                Status = r.Status,
                ManagerId = r.ManagerId,
                ManagerName = r.Manager != null ? r.Manager.FullName : null,
                ManagerNote = r.ManagerNote,
                Resolution = r.Resolution,
                Cost = r.Cost,
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt,
            })
            .ToListAsync(ct);

        var dto = new ManagerDashboardDto
        {
            TotalAssets = statusGroups.Sum(x => x.Count),
            InUseCount = statusMap.GetValueOrDefault("IN_USE"),
            InStockCount = statusMap.GetValueOrDefault("IN_STOCK"),
            MaintenanceCount = statusMap.GetValueOrDefault("MAINTENANCE"),
            BrokenCount = statusMap.GetValueOrDefault("BROKEN"),
            DisposedCount = statusMap.GetValueOrDefault("DISPOSED"),
            PendingRepairCount = pendingRepairCount,
            ByCategory = byCategory,
            RecentRepairRequests = recentRepairRequests,
        };

        return ApiResponse<ManagerDashboardDto>.Ok(dto);
    }
}

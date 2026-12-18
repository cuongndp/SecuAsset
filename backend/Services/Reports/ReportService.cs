using backend.Dtos.Common;
using backend.Dtos.Reports;
using Microsoft.EntityFrameworkCore;
using SecuAsset.Api.Data;

namespace backend.Services.Reports;

public class ReportService : IReportService
{
    private readonly AppDbContext _db;

    public ReportService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<AssetReportDto>> GetAssetReportAsync(AssetReportQueryParams query, CancellationToken ct = default)
    {
        var assetsQuery = _db.Assets
            .AsNoTracking()
            .Where(a => !a.IsDeleted);

        if (query.CategoryId.HasValue && query.CategoryId.Value > 0)
            assetsQuery = assetsQuery.Where(a => a.CategoryId == query.CategoryId.Value);

        if (query.LocationId.HasValue && query.LocationId.Value > 0)
            assetsQuery = assetsQuery.Where(a => a.LocationId == query.LocationId.Value);

        if (query.StartDate.HasValue)
        {
            var start = query.StartDate.Value.Date;
            assetsQuery = assetsQuery.Where(a => a.PurchaseDate.HasValue && a.PurchaseDate.Value >= start);
        }

        if (query.EndDate.HasValue)
        {
            var endExclusive = query.EndDate.Value.Date.AddDays(1);
            assetsQuery = assetsQuery.Where(a => a.PurchaseDate.HasValue && a.PurchaseDate.Value < endExclusive);
        }

        var rows = await assetsQuery
            .OrderByDescending(a => a.AssetId)
            .Select(a => new
            {
                a.AssetId,
                a.AssetCode,
                a.Name,
                a.CategoryId,
                CategoryName = a.Category.CategoryName,
                a.LocationId,
                LocationName = a.Location != null ? a.Location.LocationName : "—",
                a.PurchaseDate,
                Value = a.PurchasePrice ?? 0m,
                StatusCode = a.Status.StatusCode,
                a.CreatedAt,
            })
            .ToListAsync(ct);

        var categories = await _db.Categories
            .AsNoTracking()
            .Where(c => !c.IsDeleted)
            .OrderBy(c => c.CategoryId)
            .Select(c => new { c.CategoryId, c.CategoryName })
            .ToListAsync(ct);

        var locations = await _db.Locations
            .AsNoTracking()
            .Where(l => !l.IsDeleted)
            .OrderBy(l => l.LocationId)
            .Select(l => new { l.LocationId, l.LocationCode, l.LocationName })
            .ToListAsync(ct);

        var maintenanceAgg = await _db.MaintenanceSchedules
            .AsNoTracking()
            .Where(m => m.IsActive)
            .GroupBy(_ => 1)
            .Select(g => new { Count = g.Count(), TotalCost = g.Sum(x => x.Cost) })
            .FirstOrDefaultAsync(ct);

        var assignmentCount = await _db.AssetAssignments.AsNoTracking().CountAsync(ct);
        var returnCount = await _db.AssetReturns.AsNoTracking().CountAsync(ct);

        var catCountMap = rows
            .GroupBy(r => r.CategoryId)
            .ToDictionary(g => g.Key, g => g.Count());

        var locCountMap = rows
            .Where(r => r.LocationId.HasValue)
            .GroupBy(r => r.LocationId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());

        var statusCountMap = rows
            .GroupBy(r => r.StatusCode)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.OrdinalIgnoreCase);

        var timeline = rows
            .GroupBy(r => (r.PurchaseDate ?? r.CreatedAt).ToString("yyyy-MM"))
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new TimelinePointDto
            {
                Month = g.Key,
                Count = g.Count(),
            })
            .ToList();

        var dto = new AssetReportDto
        {
            TotalFilteredAssets = rows.Count,
            TotalValue = rows.Sum(r => r.Value),
            MaintenanceScheduleCount = maintenanceAgg?.Count ?? 0,
            TotalMaintenanceCost = maintenanceAgg?.TotalCost ?? 0m,
            AssignmentCount = assignmentCount,
            ReturnCount = returnCount,
            ByCategory = categories
                .Select(c => new CategoryReportDto
                {
                    CategoryId = c.CategoryId,
                    Name = c.CategoryName,
                    Count = catCountMap.GetValueOrDefault(c.CategoryId),
                })
                .ToList(),
            ByLocation = locations
                .Select(l => new LocationReportDto
                {
                    LocationId = l.LocationId,
                    Code = l.LocationCode,
                    FullName = l.LocationName,
                    Count = locCountMap.GetValueOrDefault(l.LocationId),
                })
                .ToList(),
            ByStatus = statusCountMap
                .Select(kv => new StatusReportDto { StatusCode = kv.Key, Count = kv.Value })
                .ToList(),
            Timeline = timeline,
            Assets = rows
                .Select(r => new ReportAssetRowDto
                {
                    AssetId = r.AssetId,
                    AssetCode = r.AssetCode,
                    Name = r.Name,
                    CategoryName = r.CategoryName,
                    LocationName = r.LocationName,
                    PurchaseDate = r.PurchaseDate,
                    Value = r.Value,
                    StatusCode = r.StatusCode,
                })
                .ToList(),
        };

        return ApiResponse<AssetReportDto>.Ok(dto);
    }
}

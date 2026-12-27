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

        var maintenanceQuery = _db.MaintenanceSchedules
            .AsNoTracking()
            .Where(m => m.IsActive && !m.Asset.IsDeleted);

        if (query.CategoryId.HasValue && query.CategoryId.Value > 0)
            maintenanceQuery = maintenanceQuery.Where(m => m.Asset.CategoryId == query.CategoryId.Value);

        if (query.LocationId.HasValue && query.LocationId.Value > 0)
            maintenanceQuery = maintenanceQuery.Where(m => m.Asset.LocationId == query.LocationId.Value);

        var rawMaintenance = await maintenanceQuery
            .Select(m => new
            {
                Id = m.ScheduleId,
                Source = "SCHEDULE",
                MaintenanceCode = m.MaintenanceCode ?? $"BT-{m.ScheduleId:D4}",
                m.AssetId,
                AssetCode = m.Asset.AssetCode,
                AssetName = m.Asset.Name,
                m.Asset.CategoryId,
                CategoryName = m.Asset.Category.CategoryName,
                m.Title,
                m.MaintenanceType,
                m.Status,
                m.ScheduledDate,
                m.CompletedDate,
                TechnicianName = m.TechnicianName ?? "—",
                m.Cost,
                m.CreatedAt,
            })
            .ToListAsync(ct);

        var repairQuery = _db.RepairRequests
            .AsNoTracking()
            .Where(r => !r.Asset.IsDeleted && r.Status != "REJECTED" && (r.Cost > 0 || r.Status == "COMPLETED"));

        if (query.CategoryId.HasValue && query.CategoryId.Value > 0)
            repairQuery = repairQuery.Where(r => r.Asset.CategoryId == query.CategoryId.Value);

        if (query.LocationId.HasValue && query.LocationId.Value > 0)
            repairQuery = repairQuery.Where(r => r.Asset.LocationId == query.LocationId.Value);

        var rawRepairs = await repairQuery
            .Select(r => new
            {
                Id = r.RequestId,
                Source = "REQUEST",
                MaintenanceCode = r.RequestCode,
                r.AssetId,
                AssetCode = r.Asset.AssetCode,
                AssetName = r.Asset.Name,
                r.Asset.CategoryId,
                CategoryName = r.Asset.Category.CategoryName,
                Title = !string.IsNullOrWhiteSpace(r.Resolution)
                    ? $"{r.IssueType} — {r.Resolution}"
                    : r.IssueType,
                MaintenanceType = r.RequestType == "MAINTENANCE" ? "PREVENTIVE" : "CORRECTIVE",
                r.Status,
                ScheduledDate = (DateTime?)r.CreatedAt,
                CompletedDate = r.Status == "COMPLETED" ? (DateTime?)r.UpdatedAt : null,
                TechnicianName = r.Manager != null ? r.Manager.FullName : "—",
                r.Cost,
                r.CreatedAt,
            })
            .ToListAsync(ct);

        var maintenanceRows = rawMaintenance
            .Concat(rawRepairs)
            .Where(m =>
            {
                var refDate = (m.CompletedDate ?? m.ScheduledDate ?? m.CreatedAt).Date;
                if (query.StartDate.HasValue && refDate < query.StartDate.Value.Date)
                    return false;
                if (query.EndDate.HasValue && refDate > query.EndDate.Value.Date)
                    return false;
                return true;
            })
            .OrderByDescending(m => m.CompletedDate ?? m.ScheduledDate ?? m.CreatedAt)
            .ThenByDescending(m => m.Id)
            .ToList();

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

        var preventiveRows = maintenanceRows
            .Where(m => string.Equals(m.MaintenanceType, "PREVENTIVE", StringComparison.OrdinalIgnoreCase))
            .ToList();
        var correctiveRows = maintenanceRows
            .Where(m => string.Equals(m.MaintenanceType, "CORRECTIVE", StringComparison.OrdinalIgnoreCase))
            .ToList();

        var maintenanceByMonth = maintenanceRows
            .GroupBy(m => (m.CompletedDate ?? m.ScheduledDate ?? m.CreatedAt).ToString("yyyy-MM"))
            .OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new MaintenanceMonthReportDto
            {
                Month = g.Key,
                PreventiveCost = g
                    .Where(x => string.Equals(x.MaintenanceType, "PREVENTIVE", StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Cost),
                CorrectiveCost = g
                    .Where(x => string.Equals(x.MaintenanceType, "CORRECTIVE", StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Cost),
                TotalCost = g.Sum(x => x.Cost),
                Count = g.Count(),
            })
            .ToList();

        var maintenanceByCategory = maintenanceRows
            .GroupBy(m => new { m.CategoryId, m.CategoryName })
            .Select(g => new MaintenanceCategoryReportDto
            {
                CategoryId = g.Key.CategoryId,
                Name = g.Key.CategoryName,
                PreventiveCost = g
                    .Where(x => string.Equals(x.MaintenanceType, "PREVENTIVE", StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Cost),
                CorrectiveCost = g
                    .Where(x => string.Equals(x.MaintenanceType, "CORRECTIVE", StringComparison.OrdinalIgnoreCase))
                    .Sum(x => x.Cost),
                TotalCost = g.Sum(x => x.Cost),
                Count = g.Count(),
            })
            .OrderByDescending(c => c.TotalCost)
            .ThenByDescending(c => c.Count)
            .ToList();

        var topMaintenanceAssets = maintenanceRows
            .GroupBy(m => new { m.AssetId, m.AssetCode, m.AssetName, m.CategoryName })
            .Select(g => new MaintenanceAssetSummaryDto
            {
                AssetId = g.Key.AssetId,
                AssetCode = g.Key.AssetCode,
                Name = g.Key.AssetName,
                CategoryName = g.Key.CategoryName,
                TotalCost = g.Sum(x => x.Cost),
                TicketCount = g.Count(),
            })
            .OrderByDescending(a => a.TotalCost)
            .ThenByDescending(a => a.TicketCount)
            .Take(8)
            .ToList();

        var dto = new AssetReportDto
        {
            TotalFilteredAssets = rows.Count,
            TotalValue = rows.Sum(r => r.Value),
            MaintenanceScheduleCount = maintenanceRows.Count,
            TotalMaintenanceCost = maintenanceRows.Sum(m => m.Cost),
            PreventiveCost = preventiveRows.Sum(m => m.Cost),
            PreventiveCount = preventiveRows.Count,
            CorrectiveCost = correctiveRows.Sum(m => m.Cost),
            CorrectiveCount = correctiveRows.Count,
            CompletedMaintenanceCost = maintenanceRows
                .Where(m => string.Equals(m.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                .Sum(m => m.Cost),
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
            MaintenanceByMonth = maintenanceByMonth,
            MaintenanceByCategory = maintenanceByCategory,
            TopMaintenanceAssets = topMaintenanceAssets,
            MaintenanceItems = maintenanceRows
                .Select(m => new ReportMaintenanceRowDto
                {
                    ScheduleId = m.Id,
                    Source = m.Source,
                    MaintenanceCode = m.MaintenanceCode,
                    AssetId = m.AssetId,
                    AssetCode = m.AssetCode,
                    AssetName = m.AssetName,
                    CategoryName = m.CategoryName,
                    Title = m.Title,
                    MaintenanceType = m.MaintenanceType,
                    Status = m.Status,
                    ScheduledDate = m.ScheduledDate,
                    CompletedDate = m.CompletedDate,
                    TechnicianName = m.TechnicianName,
                    Cost = m.Cost,
                })
                .ToList(),
        };

        return ApiResponse<AssetReportDto>.Ok(dto);
    }
}

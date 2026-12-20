namespace backend.Dtos.Reports;

public class AssetReportQueryParams
{
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public int? CategoryId { get; set; }
    public int? LocationId { get; set; }
}

public class AssetReportDto
{
    public int TotalFilteredAssets { get; set; }
    public decimal TotalValue { get; set; }
    public int MaintenanceScheduleCount { get; set; }
    public decimal TotalMaintenanceCost { get; set; }
    public decimal PreventiveCost { get; set; }
    public int PreventiveCount { get; set; }
    public decimal CorrectiveCost { get; set; }
    public int CorrectiveCount { get; set; }
    public decimal CompletedMaintenanceCost { get; set; }
    public int AssignmentCount { get; set; }
    public int ReturnCount { get; set; }
    public List<CategoryReportDto> ByCategory { get; set; } = new();
    public List<LocationReportDto> ByLocation { get; set; } = new();
    public List<StatusReportDto> ByStatus { get; set; } = new();
    public List<TimelinePointDto> Timeline { get; set; } = new();
    public List<ReportAssetRowDto> Assets { get; set; } = new();
    public List<MaintenanceMonthReportDto> MaintenanceByMonth { get; set; } = new();
    public List<MaintenanceCategoryReportDto> MaintenanceByCategory { get; set; } = new();
    public List<MaintenanceAssetSummaryDto> TopMaintenanceAssets { get; set; } = new();
    public List<ReportMaintenanceRowDto> MaintenanceItems { get; set; } = new();
}

public class CategoryReportDto
{
    public int CategoryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class LocationReportDto
{
    public int LocationId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class StatusReportDto
{
    public string StatusCode { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class TimelinePointDto
{
    public string Month { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class ReportAssetRowDto
{
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public string LocationName { get; set; } = string.Empty;
    public DateTime? PurchaseDate { get; set; }
    public decimal Value { get; set; }
    public string StatusCode { get; set; } = string.Empty;
}

public class MaintenanceMonthReportDto
{
    public string Month { get; set; } = string.Empty;
    public decimal PreventiveCost { get; set; }
    public decimal CorrectiveCost { get; set; }
    public decimal TotalCost { get; set; }
    public int Count { get; set; }
}

public class MaintenanceCategoryReportDto
{
    public int CategoryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal PreventiveCost { get; set; }
    public decimal CorrectiveCost { get; set; }
    public decimal TotalCost { get; set; }
    public int Count { get; set; }
}

public class MaintenanceAssetSummaryDto
{
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public decimal TotalCost { get; set; }
    public int TicketCount { get; set; }
}

public class ReportMaintenanceRowDto
{
    public int ScheduleId { get; set; }
    public string Source { get; set; } = "SCHEDULE";
    public string MaintenanceCode { get; set; } = string.Empty;
    public int AssetId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string CategoryName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string MaintenanceType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime? ScheduledDate { get; set; }
    public DateTime? CompletedDate { get; set; }
    public string TechnicianName { get; set; } = string.Empty;
    public decimal Cost { get; set; }
}

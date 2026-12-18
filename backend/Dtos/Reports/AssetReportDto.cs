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
    public int AssignmentCount { get; set; }
    public int ReturnCount { get; set; }
    public List<CategoryReportDto> ByCategory { get; set; } = new();
    public List<LocationReportDto> ByLocation { get; set; } = new();
    public List<StatusReportDto> ByStatus { get; set; } = new();
    public List<TimelinePointDto> Timeline { get; set; } = new();
    public List<ReportAssetRowDto> Assets { get; set; } = new();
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
